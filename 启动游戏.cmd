@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "GAME_URL=http://localhost:8080"
set "GAME_JAR=%CD%\outputs\typing-tug-server-v3-corpus-db.jar"
set "GAME_LOG=%CD%\work\runtime\typing-tug-server.log"

if not exist "%GAME_JAR%" (
  set "GAME_JAR=%CD%\outputs\typing-tug-server-v3.jar"
)
if not exist "%GAME_JAR%" (
  set "GAME_JAR=%CD%\backend\target\typing-tug-server-0.1.0.jar"
)
if not exist "%GAME_JAR%" (
  echo [Error] Game package not found. Please run scripts\package-release.cmd first.
  pause
  exit /b 1
)

if "%TUG_JAVA_HOME%"=="" set "TUG_JAVA_HOME=D:\app-dev\jdk\jdk17.0.12"
set "GAME_JAVA=%TUG_JAVA_HOME%\bin\java.exe"
set "GAME_JAVA_ARGS=-Dspring.profiles.active=local"

if not exist "%GAME_JAVA%" (
  echo [Error] Java 17 not found:
  echo %GAME_JAVA%
  echo Set TUG_JAVA_HOME to your JDK 17 directory, then start again.
  pause
  exit /b 1
)

for /f "tokens=5" %%P in ('netstat -ano ^| findstr /r /c:":8080 .*LISTENING"') do set "GAME_PORT_PID=%%P"
if defined GAME_PORT_PID (
  powershell.exe -NoProfile -Command "$p = Get-CimInstance Win32_Process -Filter 'ProcessId=%GAME_PORT_PID%'; if ($p.CommandLine -match 'typing-tug-server') { Stop-Process -Id %GAME_PORT_PID% -Force }"
  ping 127.0.0.1 -n 2 >nul
)

if not exist "%CD%\work\runtime" mkdir "%CD%\work\runtime"
start "Typing Tug Server" /min cmd.exe /d /c ""%GAME_JAVA%" %GAME_JAVA_ARGS% -jar "%GAME_JAR%" 1> "%GAME_LOG%" 2>&1"

echo Starting game server...
for /l %%I in (1,1,20) do (
  curl.exe --silent --fail --max-time 1 "%GAME_URL%" >nul 2>&1
  if not errorlevel 1 (
    explorer.exe "%GAME_URL%"
    echo Game is ready: %GAME_URL%
    exit /b 0
  )
  ping 127.0.0.1 -n 2 >nul
)

echo [Error] Server did not become ready. Check this log:
echo %GAME_LOG%
pause
exit /b 1
