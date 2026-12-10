@echo off
REM =====================================================================
REM  Sao luu schema EVENTKIT bang Oracle Data Pump (expdp)
REM  Chay tay: nhap dup file nay. Chay tu dong: xem huong dan Task Scheduler ben duoi.
REM
REM  CHUAN BI 1 LAN (chay bang SQL*Plus / SQL Developer voi user SYS hoac SYSTEM):
REM     GRANT READ, WRITE ON DIRECTORY DATA_PUMP_DIR TO EVENTKIT;
REM     SELECT directory_path FROM dba_directories WHERE directory_name = 'DATA_PUMP_DIR';
REM  -> Copy duong dan vua xem duoc vao bien DUMP_DIR ben duoi.
REM
REM  Mat khau DB lay tu bien moi truong DB_PASSWORD (khong ghi trong file nay).
REM  Dat 1 lan:  setx DB_PASSWORD "mat_khau_db"   (mo lai cua so CMD sau khi chay)
REM =====================================================================

set DB_USER=EVENTKIT
set DB_CONN=localhost:1521/orcl
REM Duong dan thuc te cua DATA_PUMP_DIR tren may ban (sua cho dung):
set DUMP_DIR=C:\app\oracle\admin\orcl\dpdump
REM So ngay giu ban sao luu cu
set KEEP_DAYS=14

if "%DB_PASSWORD%"=="" (
    echo [LOI] Chua dat bien moi truong DB_PASSWORD
    exit /b 1
)

for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd_HHmm"') do set STAMP=%%i

echo Dang sao luu schema %DB_USER% ...
expdp %DB_USER%/%DB_PASSWORD%@%DB_CONN% schemas=%DB_USER% directory=DATA_PUMP_DIR dumpfile=eventkit_%STAMP%.dmp logfile=eventkit_%STAMP%.log
if errorlevel 1 (
    echo [LOI] Sao luu that bai, xem file eventkit_%STAMP%.log trong %DUMP_DIR%
    exit /b 1
)
echo Xong: %DUMP_DIR%\eventkit_%STAMP%.dmp

echo Xoa ban sao luu cu hon %KEEP_DAYS% ngay ...
forfiles /p "%DUMP_DIR%" /m eventkit_*.* /d -%KEEP_DAYS% /c "cmd /c del @path" 2>nul
exit /b 0

REM =====================================================================
REM  CHAY TU DONG HANG NGAY (2 gio sang) - mo CMD voi quyen Administrator:
REM    schtasks /create /tn "EventKit Backup" /tr "D:\my-project\EventKit\EventKit-main\scripts\backup-oracle.bat" /sc daily /st 02:00
REM
REM  KHOI PHUC tu 1 ban sao luu (ghi de schema hien tai, can than!):
REM    impdp EVENTKIT/mat_khau@localhost:1521/orcl schemas=EVENTKIT directory=DATA_PUMP_DIR dumpfile=eventkit_YYYYMMDD_HHMM.dmp table_exists_action=replace
REM =====================================================================
