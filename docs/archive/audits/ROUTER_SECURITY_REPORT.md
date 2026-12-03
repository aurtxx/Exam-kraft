# Syrotech GPON/XPON Router Security & Hardware Report

## 1. Network & Hardware Identification
- **Gateway IP:** `192.168.1.1`
- **Router MAC Address:** `7c:a9:6b:43:12:00`
- **MAC OUI Vendor:** Syrotech Networks. Ltd. (`7c:a9:6b`)
- **Web Admin Server:** `Boa/0.94.13`
- **Admin Login Endpoint:** `http://192.168.1.1/cgi-bin/index2.asp` (`SESSIONID=boasid...`, HTTP 401)
- **Likely Hardware Models:**
  - `SY-GPON-1110-WDONT`
  - `SY-GPON-2010-WADONT`
  - `SY-GPON-1010-WONT`

## 2. Documented Vulnerabilities (CVEs & CERT-In Advisories)

### `SY-GPON-1110-WDONT` (Firmware `3.1.02–231102` / `3.1.02–240517`)
- **CVE-2025-63729:** Sensitive file/key disclosure allowing extraction of SSL private keys, CA certificates, and client certificates (`.pem`) from `/etc`.
- **CVE-2024-41690:** Cleartext storage of default credentials in firmware/database.
- **CVE-2024-41684:** Session cookie (`SESSIONID`) transmitted without `Secure` flag over HTTP.
- **CVE-2024-41685:** Session cookie (`SESSIONID`) missing `HttpOnly` flag (XSS exposure).
- **CVE-2024-41686:** Improper password policy enforcement.

### `SY-GPON-2010-WADONT` (Firmware `V2.1.05-210329` and earlier)
- **CVE-2025-10957 (CERT-In `CIVN-2025-0223`):** Unrestricted FTP access / improper access control using default credentials, exposing system configurations and credential files. Patched in `V2.1.08-241213`+.

## 3. Defensive Hardening Checklist
1. Change default admin and Wi-Fi passwords immediately.
2. Disable WAN/Remote Management (HTTP, HTTPS, FTP, Telnet, SSH) so `192.168.1.1` is only reachable on the local LAN.
3. Request ISP/vendor firmware update to patched releases (`V2.1.08-241213`+ or latest).
4. Disable WPS and UPnP if not required.
