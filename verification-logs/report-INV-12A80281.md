# CyberSentinel AI - Threat Intelligence Report

**Investigation:** INV-12A80281  
**Target:** CVE-2021-44228 (cve)  
**Generated:** 2026-12-12T06:58:51.078Z

## 1. Executive Summary
CVE-2021-44228 (Log4Shell) affects Apache Log4j2 (specifically log4j-core) versions 2.0-beta9 through 2.15.0 (excluding security releases 2.12.2, 2.12.3, and 2.3.1). NIST National Vulnerability Database and MITRE CVE Program report a CVSS v3.1 score of 10.0 (Critical). CISA Known Exploited Vulnerabilities Catalog confirms active exploitation in the wild, specifically noting use in ransomware campaigns, while MITRE reports public exploits exist. The vendor advisory (logging.apache.org) and NIST confirm that only log4j-core is vulnerable, whereas log4j-api, log4net, and log4cxx are not impacted. Complete removal of the vulnerable JNDI lookup functionality was introduced in version 2.16.0 and backports 2.12.2, 2.12.3, and 2.3.1.

## 2. Investigation Target
- Target: CVE-2021-44228
- Type: cve

## 3. Threat Description
Apache Log4j2 2.0-beta9 through 2.15.0 (excluding 2.12.2, 2.12.3, 2.3.1) JNDI features do not protect against attacker-controlled LDAP endpoints. An attacker controlling log messages can execute arbitrary code from LDAP servers when message lookup substitution is enabled. Disabled by default from 2.15.0; removed from 2.16.0. Specific to log4j-core; does not affect log4net, log4cxx, or other Apache Logging Services projects.

## 4. Key Findings
- **[CORROBORATED] CVE-2021-44228: vulnerability description** - Apache Log4j2 2.0-beta9 through 2.15.0 (excluding 2.12.2, 2.12.3, 2.3.1) JNDI features do not protect against attacker-controlled LDAP endpoints. An attacker controlling log messages can execute arbitrary code from LDAP servers when message lookup substitution is enabled. Disabled by default from 2.15.0; removed from 2.16.0. Specific to log4j-core; does not affect log4net, log4cxx, or other Apache Logging Services projects. (confidence 85%; sources: https://nvd.nist.gov/vuln/detail/CVE-2021-44228, https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=CVE-2021-44228, https://www.cve.org/CVERecord?id=CVE-2021-44228, https://logging.apache.org/log4j/2.x/security.html)
- **[CORROBORATED] CVSS base score 10.0 agreed across sources** - NIST National Vulnerability Database and MITRE CVE Program (cve.org) and Vendor advisory (logging.apache.org) report the same CVSS base score. (confidence 90%; sources: https://nvd.nist.gov/vuln/detail/CVE-2021-44228, https://www.cve.org/CVERecord?id=CVE-2021-44228, https://logging.apache.org/log4j/2.x/security.html)
- **[CORROBORATED] Affected products** - Apache Log4j2 2.0-beta9 through 2.15.0 (excluding security releases 2.12.2, 2.12.3, and 2.3.1); Apache Log4j2; Apache Log4j 2 (log4j-core). Versions: 2.0-beta9 through 2.15.0 (confidence 80%; sources: https://nvd.nist.gov/vuln/detail/CVE-2021-44228, https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=CVE-2021-44228, https://www.cve.org/CVERecord?id=CVE-2021-44228, https://logging.apache.org/log4j/2.x/security.html)
- **[CORROBORATED] Exploitation reported in the wild** - NIST National Vulnerability Database: This CVE is in CISA's Known Exploited Vulnerabilities Catalog | CISA Known Exploited Vulnerabilities Catalog: Listed in CISA KEV - Known to be used in ransomware campaigns (confidence 95%; sources: https://nvd.nist.gov/vuln/detail/CVE-2021-44228, https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=CVE-2021-44228)
- **[VERIFIED] NIST National Vulnerability Database: remediation guidance** - Apache released Log4j 2.15.0 disabling the vulnerable behavior by default, then 2.16.0 completely removing the functionality. Security patches 2.12.2, 2.12.3, and 2.3.1 were issued for older branches. Vendor advisory: https://logging.apache.org/log4j/2.x/security.html. Microsoft patch guidance: https://msrc-blog.microsoft.com/2021/12/11/microsofts-response-to-cve-2021-44228-apache-log4j2/. Oracle patches: https://www.oracle.com/security-alerts/cpuapr2022.html, https://www.oracle.com/security-alerts/cpujan2022.html. (confidence 80%; sources: https://nvd.nist.gov/vuln/detail/CVE-2021-44228)
- **[VERIFIED] CISA Known Exploited Vulnerabilities Catalog: remediation guidance** - For all affected software assets for which updates exist, the only acceptable remediation actions are: 1) Apply updates; OR 2) remove affected assets from agency networks. Temporary mitigations using one of the measures provided at https://www.cisa.gov/uscert/ed-22-02-apache-log4j-recommended-mitigation-measures are only acceptable until updates are available. (confidence 80%; sources: https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=CVE-2021-44228)
- **[VERIFIED] MITRE CVE Program (cve.org): remediation guidance** - Upgrade to Apache Log4j 2.16.0 or later, or 2.12.2 / 2.12.3 / 2.3.1 security releases. (confidence 80%; sources: https://www.cve.org/CVERecord?id=CVE-2021-44228)
- **[VERIFIED] Vendor advisory (logging.apache.org): remediation guidance** - Upgrade to Log4j 2.3.1 (for Java 6), 2.12.2 (for Java 7), or 2.15.0 (for Java 8 and later). For Log4j 1: upgrade to Log4j 2; audit logging configuration to ensure no JMSAppender configured (separate CVE-2021-4104 filed for Log4j 1). (confidence 80%; sources: https://logging.apache.org/security.html)
- **[HYPOTHESIS] Initial Access via Perimeter Services** - Given CISA's confirmation of ransomware campaign activity, external-facing applications logging untrusted headers or inputs are primary candidates for initial enterprise compromise. (confidence 30%; sources: n/a)

## 5. Source Comparison
- CVSS base score [match]: NIST National Vulnerability Database: 10.0 (CVSS 3.1) | CISA Known Exploited Vulnerabilities Catalog: unavailable | MITRE CVE Program (cve.org): 10.0 (CVSS 3.1) | Vendor advisory (logging.apache.org): 10.0 (CVSS 3.1)
- Reported severity [match]: NIST National Vulnerability Database: CRITICAL | CISA Known Exploited Vulnerabilities Catalog: unavailable | MITRE CVE Program (cve.org): CRITICAL | Vendor advisory (logging.apache.org): CRITICAL
- Affected products [match]: NIST National Vulnerability Database: Apache Log4j2 2.0-beta9 through 2.15.0 (excluding security releases 2.12.2, 2.12.3, and 2.3.1) | CISA Known Exploited Vulnerabilities Catalog: Apache Log4j2 | MITRE CVE Program (cve.org): Apache Log4j2 | Vendor advisory (logging.apache.org): Apache Log4j 2 (log4j-core)
- Affected versions [match]: NIST National Vulnerability Database: 2.0-beta9 through 2.15.0 | CISA Known Exploited Vulnerabilities Catalog: unavailable | MITRE CVE Program (cve.org): 2.0-beta9 through 2.15.0 (excluding 2.12.2, 2.12.3, 2.3.1) | Vendor advisory (logging.apache.org): log4j-core [2.0-beta9, 2.3.1) ∪ [2.4, 2.12.2) ∪ [2.13.0, 2.15.0)
- Exploitation status [match]: NIST National Vulnerability Database: This CVE is in CISA's Known Exploited Vulnerabilities Catalog | CISA Known Exploited Vulnerabilities Catalog: Listed in CISA KEV - Known to be used in ransomware campaigns | MITRE CVE Program (cve.org): Publicly available exploits exist | Vendor advisory (logging.apache.org): page does not contain wording about exploitation in the wild or targeted attack
- Published [single-source]: NIST National Vulnerability Database: Dec 10, 2021 | CISA Known Exploited Vulnerabilities Catalog: 2021-12-10 | MITRE CVE Program (cve.org): 2021-12-10 | Vendor advisory (logging.apache.org): not shown on page
- Last updated [single-source]: NIST National Vulnerability Database: Aug 11, 2026 | CISA Known Exploited Vulnerabilities Catalog: unavailable | MITRE CVE Program (cve.org): 2023-04-03 | Vendor advisory (logging.apache.org): not shown on page

## 6. Evidence and Citations
- NIST National Vulnerability Database <https://nvd.nist.gov/vuln/detail/CVE-2021-44228> (run e5520d1b-aa04-403d-b9d2-e59af98b8372)
  - "Apache Log4j2 2.0-beta9 through 2.15.0 (excluding security releases 2.12.2, 2.12.3, and 2.3.1)" / "Note that this vulnerability is specific to log4j-core and does not affect log4net, log4cxx, or other Apache Logging Services projects." / "This CVE is in CISA's Known Exploited Vulnerabilities Catalog"
- CISA Known Exploited Vulnerabilities Catalog <https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=CVE-2021-44228> (run 3e23e1b7-d81c-4bea-9869-21c918691628)
  - "Showing 1 to 2 of 2 results for "CVE-2021-44228"" / "Apache Log4j2 contains a vulnerability where JNDI features do not protect against attacker-controlled JNDI-related endpoints" / "Known to be used in ransomware campaigns: Known"
- MITRE CVE Program (cve.org) <https://www.cve.org/CVERecord?id=CVE-2021-44228> (run d8f482e7-19e3-4d92-86de-7262d6788e58)
  - "Apache Log4j2 2.0-beta9 through 2.15.0 (excluding security releases 2.12.2, 2.12.3, and 2.3.1) JNDI features used in configuration, log messages, and parameters do not protect against attacker controlled LDAP and other JNDI related endpoints." / "From version 2.16.0 (along with 2.12.2, 2.12.3, and 2.3.1), this functionality has been completely removed." / "Note that this vulnerability is specific to log4j-core and does not affect log4net, log4cxx, or other Apache Logging Services projects."
- Vendor advisory (logging.apache.org) <https://logging.apache.org/log4j/2.x/security.html> (run 4856ce25-641b-4b44-9055-79de6fbbbb51)
  - "CVSS 3.x Score & Vector: 10.0 CRITICAL (CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H)" / "only the log4j-core JAR file is impacted by this vulnerability. Applications using only the log4j-api JAR file without the log4j-core JAR file are not impacted by this vulnerability" / "Upgrade to Log4j 2.3.1 (for Java 6), 2.12.2 (for Java 7), or 2.15.0 (for Java 8 and later)"

## 7. Conflicting Intelligence
No conflicts detected between the sources that were researched.

## 8. Risk Assessment
- Threat: Apache Log4j2 Remote Code Execution Vulnerability (Log4Shell) (Remote code execution)
- Reported severity: Critical (CVSS 10)
- Exploitation: Confirmed exploited
- Evidence quality: Strong; confidence High (95%)
- Priority: P1 - Immediate - Exploitation in the wild is reported by an authoritative source. Prioritise independently of CVSS severity.
- Business impact: Successful exploitation allows remote code execution via attacker-controlled LDAP endpoints. CISA notes this vulnerability is actively utilized in ransomware campaigns, posing immediate risks of unauthorized system control, data compromise, and operational disruption.
- Exposure: Exposure depends on whether an application includes the log4j-core component and logs untrusted user-controlled input with message lookup substitution enabled. Deployments using only log4j-api or non-Java logging components are not vulnerable.

## 9. Exploitation Status
Confirmed exploited. Reported by NIST National Vulnerability Database, CISA Known Exploited Vulnerabilities Catalog: "This CVE is in CISA's Known Exploited Vulnerabilities Catalog"

## 10. Defensive Recommendations
- **[Critical] Determine whether any of the affected products are deployed: Apache Log4j2 2.0-beta9 through 2.15.0 (excluding security releases 2.12.2, 2.12.3, and 2.3.1); Apache Log4j2; Apache Log4j 2 (log4j-core).** - Risk only applies where the vulnerable product and version are present. Use asset inventory / SBOM to confirm exposure before scheduling work. (Team: IT Asset Management / Vulnerability Management; source: https://nvd.nist.gov/vuln/detail/CVE-2021-44228)
- **[Critical] Apply the official remediation guidance: Upgrade to Log4j 2.3.1 (for Java 6), 2.12.2 (for Java 7), or 2.15.0 (for Java 8 and later). For Log4j 1: upgrade to Log4j 2; audit logging configuration to ensure no JMSAppender configured (separate CVE-2021-4104 filed for Log4j 1).** - Published by Vendor advisory (logging.apache.org). Verify the exact fixed version on the source page before deploying. (Team: IT Operations / Patch Management; source: https://logging.apache.org/security.html)
- **[Critical] Treat as active-threat response: restrict internet exposure of affected systems until patched and review logs for indicators of compromise.** - An authoritative source reports exploitation in the wild, so compromise may already have occurred on unpatched, exposed systems. (Team: Security Operations / Incident Response; source: https://nvd.nist.gov/vuln/detail/CVE-2021-44228)
- **[High] Review network exposure and perimeter/WAF/IPS logs for the affected service for anomalous requests since public disclosure.** - Confirmed exploitation raises the likelihood of prior scanning or attack attempts against exposed instances. (Team: Network Security; source: https://nvd.nist.gov/vuln/detail/CVE-2021-44228)
- **[Low] Monitor the vendor, NVD and CISA KEV entries for updates to severity, affected versions and exploitation status.** - Severity and exploitation data change over time; sources in this report reflect the moment of research. (Team: Vulnerability Management; source: https://nvd.nist.gov/vuln/detail/CVE-2021-44228)
- **[Critical] Upgrade all instances of log4j-core to 2.16.0 or higher, or relevant security releases (2.12.2/2.12.3 for Java 7, 2.3.1 for Java 6).** - Completely removes vulnerable JNDI lookup functionality as documented by MITRE CVE Program and NIST NVD. (Team: Software Engineering; source: https://www.cve.org/CVERecord?id=CVE-2021-44228)
- **[Critical] Remove affected assets from production networks if immediate updates cannot be applied.** - CISA KEV remediation guidance specifies that if updates cannot be applied, affected assets must be removed from networks due to ongoing ransomware threats. (Team: Infrastructure & Operations; source: https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=CVE-2021-44228)
- **[High] Audit Java application dependencies to confirm whether log4j-core is packaged versus log4j-api alone.** - Vendor advisory verifies that applications utilizing only the log4j-api JAR file without log4j-core are not impacted. (Team: Application Security; source: https://logging.apache.org/log4j/2.x/security.html)

## 11. Investigation Limitations
- Data was extracted by an autonomous browser agent (TinyFish) at the time of the investigation; verify critical values against the linked source pages.
- Reported severity (CVSS) is not organisational risk. Contextual impact depends on whether the product is deployed and exposed in your environment.

## 12. Source References
- NIST National Vulnerability Database: https://nvd.nist.gov/vuln/detail/CVE-2021-44228 [completed]
- CISA Known Exploited Vulnerabilities Catalog: https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=CVE-2021-44228 [completed]
- MITRE CVE Program (cve.org): https://www.cve.org/CVERecord?id=CVE-2021-44228 [completed]
- Vendor advisory (logging.apache.org): https://logging.apache.org/log4j/2.x/security.html [completed]