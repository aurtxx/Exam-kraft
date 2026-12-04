"""Mind Chunk AI diagnostic generator for organization-level exam and system health."""
from collections import defaultdict
from django.conf import settings
from django.db.models import Count
from django.utils import timezone

from apps.core.views import _check_db_ok, _check_redis_ok
from apps.engine.models import AttemptStatus, ExaminationAttempt
from apps.examinations.models import Examination

from .models import QuestionResponseReview, Result


Outcome = QuestionResponseReview.Outcome


def _collect_question_anomalies(organization, now):
    """Detect questions with >= 3 attempts showing low accuracy (<25%) or top-quartile failures."""
    reviews_qs = QuestionResponseReview.objects.select_related(
        'question',
        'question__question_bank',
        'section__scorecard__result__attempt__examination',
    ).filter(question__isnull=False)

    results_qs = Result.objects.select_related('attempt__examination')

    if organization is not None:
        reviews_qs = reviews_qs.filter(
            section__scorecard__result__attempt__examination__organization=organization,
        )
        results_qs = results_qs.filter(
            attempt__examination__organization=organization,
        )

    # Identify top-quartile result IDs per examination
    results_by_exam = defaultdict(list)
    for res in results_qs.only('id', 'total_score', 'percentile', 'attempt__examination_id'):
        results_by_exam[res.attempt.examination_id].append(res)

    top_quartile_result_ids = set()
    for exam_id, exam_results in results_by_exam.items():
        if not exam_results:
            continue
        sorted_res = sorted(exam_results, key=lambda r: r.total_score, reverse=True)
        cutoff = max(1, len(sorted_res) // 4)
        for res in sorted_res[:cutoff]:
            top_quartile_result_ids.add(res.id)

    # Aggregate per-question stats
    stats = defaultdict(lambda: {
        'question': None,
        'attempts': 0,
        'correct': 0,
        'incorrect': 0,
        'unanswered': 0,
        'total_time': 0,
        'top_attempts': 0,
        'top_incorrect': 0,
    })

    for rev in reviews_qs:
        q = rev.question
        bucket = stats[q.id]
        bucket['question'] = q
        bucket['attempts'] += 1
        bucket['total_time'] += rev.time_spent_seconds or 0

        if rev.outcome in (Outcome.CORRECT, Outcome.CANCELLED):
            bucket['correct'] += 1
        elif rev.outcome == Outcome.INCORRECT:
            bucket['incorrect'] += 1
        elif rev.outcome == Outcome.UNANSWERED:
            bucket['unanswered'] += 1

        result_id = rev.section.scorecard.result_id
        if result_id in top_quartile_result_ids:
            bucket['top_attempts'] += 1
            if rev.outcome == Outcome.INCORRECT:
                bucket['top_incorrect'] += 1

    anomalies = []
    for q_id, data in stats.items():
        total = data['attempts']
        if total < 3:
            continue

        accuracy = data['correct'] / total
        top_fail_rate = (data['top_incorrect'] / data['top_attempts']) if data['top_attempts'] > 0 else 0.0
        avg_time = data['total_time'] / total

        reasons = []
        if accuracy < 0.25:
            reasons.append(
                f"Low accuracy ({accuracy * 100:.1f}% across {total} attempts) — possible mis-key or ambiguity."
            )
        if data['top_attempts'] > 0 and top_fail_rate >= 0.5:
            reasons.append(
                f"Top-scoring candidates failing ({data['top_incorrect']}/{data['top_attempts']} in top quartile)."
            )

        if not reasons:
            continue

        q = data['question']
        anomalies.append({
            'type': 'QUESTION_ANOMALY',
            'severity': 'HIGH' if accuracy < 0.25 else 'MEDIUM',
            'question_id': str(q.id),
            'question_number': q.question_number,
            'question_bank': q.question_bank.name if q.question_bank_id else '',
            'section': q.section_name,
            'prompt_preview': (q.content_text or '')[:160],
            'attempts': total,
            'correct': data['correct'],
            'incorrect': data['incorrect'],
            'unanswered': data['unanswered'],
            'accuracy_pct': round(accuracy * 100, 2),
            'top_quartile_fail_pct': round(top_fail_rate * 100, 2),
            'avg_time_seconds': round(avg_time, 1),
            'reasons': reasons,
            'suggested_action': 'Inspect question wording and answer key; check if key is mis-mapped or question is ambiguous.',
        })

    return anomalies, len(stats)


def _collect_stalled_attempts(organization, now):
    """Find IN_PROGRESS attempts whose server_deadline has already passed."""
    qs = ExaminationAttempt.objects.select_related('examination', 'user').filter(
        status=AttemptStatus.IN_PROGRESS,
        server_deadline__lt=now,
    )
    if organization is not None:
        qs = qs.filter(examination__organization=organization)

    total_stalled = qs.count()
    anomalies = []
    for attempt in qs.order_by('server_deadline')[:25]:
        anomalies.append({
            'type': 'STALLED_ATTEMPT',
            'severity': 'MEDIUM',
            'attempt_id': str(attempt.id),
            'exam_id': str(attempt.examination_id),
            'exam_name': attempt.examination.name,
            'user_id': str(attempt.user_id),
            'username': attempt.user.username,
            'server_deadline': attempt.server_deadline.isoformat(),
            'reasons': ['Attempt remains IN_PROGRESS past server_deadline.'],
            'suggested_action': 'Trigger auto-submit reconciliation or inspect worker/timer sync.',
        })
    return anomalies, total_stalled


def generate_mind_chunk(organization) -> dict:
    """Build a structured diagnostic packet (JSON + Markdown prompt) for AI agents."""
    now = timezone.now()

    question_anomalies, questions_analyzed = _collect_question_anomalies(organization, now)
    stalled_anomalies, stalled_count = _collect_stalled_attempts(organization, now)

    db_config = settings.DATABASES.get('default', {})
    cache_config = settings.CACHES.get('default', {})
    db_ok = _check_db_ok()
    redis_ok = _check_redis_ok(cache_config)

    vault_initialized = bool(
        organization is not None
        and getattr(organization, 'admin_public_key_pem', '')
        and getattr(organization, 'admin_encrypted_private_key', '')
    )

    system_health = {
        'db_engine': db_config.get('ENGINE', ''),
        'db_ok': db_ok,
        'cache_backend': cache_config.get('BACKEND', ''),
        'redis_ok': redis_ok,
        'vault_initialized': vault_initialized,
    }

    anomalies = list(question_anomalies) + list(stalled_anomalies)
    if organization is not None and not vault_initialized:
        anomalies.append({
            'type': 'VAULT_UNINITIALIZED',
            'severity': 'LOW',
            'organization_id': str(organization.id),
            'organization_name': organization.name,
            'reasons': ['Organization RSA answer-key vault is not initialized.'],
            'suggested_action': 'Initialize the Admin vault via POST /api/v1/organizations/setup-vault/.',
        })

    exam_qs = Examination.all_objects.all()
    attempt_qs = ExaminationAttempt.objects.all()
    result_qs = Result.objects.all()
    if organization is not None:
        exam_qs = exam_qs.filter(organization=organization)
        attempt_qs = attempt_qs.filter(examination__organization=organization)
        result_qs = result_qs.filter(attempt__examination__organization=organization)

    summary = {
        'organization_id': str(organization.id) if organization is not None else None,
        'organization_name': organization.name if organization is not None else 'All Organizations',
        'total_exams': exam_qs.count(),
        'total_attempts': attempt_qs.count(),
        'evaluated_results': result_qs.count(),
        'questions_analyzed': questions_analyzed,
        'stalled_attempts_count': stalled_count,
        'question_anomalies_count': len(question_anomalies),
        'anomalies_count': len(anomalies),
    }

    agent_instructions = []
    for item in question_anomalies:
        agent_instructions.append(
            f"Audit question {item['question_id']} (Q#{item['question_number']} in {item['section']}): "
            f"accuracy {item['accuracy_pct']}% across {item['attempts']} attempts "
            f"(top-quartile fail {item['top_quartile_fail_pct']}%). Verify key and wording."
        )
    if stalled_count > 0:
        agent_instructions.append(
            f"Reconcile {stalled_count} overdue IN_PROGRESS attempt(s) past server_deadline."
        )
    if organization is not None and not vault_initialized:
        agent_instructions.append(
            "Initialize the organization answer-key vault via /api/v1/organizations/setup-vault/ "
            "before unlocking encrypted exam results."
        )
    if not db_ok:
        agent_instructions.append("Investigate database connectivity failure immediately.")
    if not agent_instructions:
        agent_instructions.append("No critical anomalies detected; platform diagnostics are nominal.")

    md_lines = [
        f"# ExamKraft Mind Chunk Diagnostic ({summary['organization_name']})",
        f"- Generated at: `{now.isoformat()}`",
        f"- Exams: {summary['total_exams']} | Attempts: {summary['total_attempts']} | Evaluated Results: {summary['evaluated_results']}",
        f"- Questions Analyzed: {questions_analyzed} | Anomalies: {len(anomalies)} | Stalled Attempts: {stalled_count}",
        f"- System Health: DB=`{'OK' if db_ok else 'ERROR'}` (`{system_health['db_engine']}`), "
        f"Redis=`{'OK' if redis_ok else 'INACTIVE'}`, Vault=`{'INITIALIZED' if vault_initialized else 'UNINITIALIZED'}`",
        "",
        "## Agent Instructions",
    ]
    for idx, instr in enumerate(agent_instructions, start=1):
        md_lines.append(f"{idx}. {instr}")

    if anomalies:
        md_lines.extend(["", "## Detected Anomalies"])
        for item in anomalies:
            reasons_text = "; ".join(item.get('reasons', []))
            ident = item.get('question_id') or item.get('attempt_id') or item.get('organization_id') or 'system'
            md_lines.append(f"- **[{item['severity']}] {item['type']}** (`{ident}`): {reasons_text}")

    return {
        'generated_at': now.isoformat(),
        'summary': summary,
        'anomalies': anomalies,
        'system_health': system_health,
        'agent_instructions': agent_instructions,
        'markdown_prompt': "\n".join(md_lines),
    }
