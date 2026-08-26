@echo off
setlocal
set ROOT=%~dp0..
if "%TUG_JAVA_HOME%"=="" set "TUG_JAVA_HOME=D:\app-dev\jdk\jdk17.0.12"
set "JAVA_HOME=%TUG_JAVA_HOME%"
set "PATH=%JAVA_HOME%\bin;%PATH%"
if not exist "%JAVA_HOME%\bin\java.exe" (
  echo Java 17 was not found. Set TUG_JAVA_HOME to the JDK 17 directory.
  exit /b 1
)
pushd "%ROOT%\frontend"
call npm.cmd ci --cache .npm-cache
if errorlevel 1 goto :failed
call npm.cmd run build
if errorlevel 1 goto :failed
popd
pushd "%ROOT%\backend"
call mvn.cmd -s settings.xml -Dmaven.repo.local=.m2 clean package
if errorlevel 1 goto :failed
popd
echo.
echo Package ready: %ROOT%\backend\target\typing-tug-server-0.1.0.jar
exit /b 0
:failed
popd
echo Packaging failed. Fix the error above and retry.
exit /b 1
