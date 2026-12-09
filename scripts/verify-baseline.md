# Check that V1 equals your real schema (optional, 2 minutes)

Flyway will NOT run V1 on an existing database - it trusts that the schema already
matches. To be sure, build a scratch database from V1 and compare. PowerShell
(adjust the path to mysql/mysqldump if they are not in PATH), project root folder:

    mysql -u root -p -e "CREATE DATABASE beauty_crm_v1 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
    mysql -u root -p beauty_crm_v1 -e "source src/main/resources/db/migration/V1__baseline.sql"

    mysqldump -u root -p --no-data --skip-comments --skip-add-drop-table --result-file=real.sql beauty_crm
    mysqldump -u root -p --no-data --skip-comments --skip-add-drop-table --result-file=v1.sql   beauty_crm_v1

    (Get-Content real.sql) -replace ' AUTO_INCREMENT=\d+','' | Set-Content real.norm.sql
    (Get-Content v1.sql)   -replace ' AUTO_INCREMENT=\d+','' | Set-Content v1.norm.sql
    fc.exe real.norm.sql v1.norm.sql        # "no differences encountered" = OK

    mysql -u root -p -e "DROP DATABASE beauty_crm_v1"
    Remove-Item real.sql, v1.sql, real.norm.sql, v1.norm.sql

(On the schema dump of the original project the two schemas are identical - verified.)
