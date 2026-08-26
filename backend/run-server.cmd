@echo off
setlocal
if "%TUG_JAVA_HOME%"=="" set "TUG_JAVA_HOME=D:\app-dev\jdk\jdk17.0.12"
if not exist "%TUG_JAVA_HOME%\bin\java.exe" (
  echo Java 17 was not found. Set TUG_JAVA_HOME to the JDK 17 directory.
  exit /b 1
)
"%TUG_JAVA_HOME%\bin\java.exe" -jar "%~dp0target\typing-tug-server-0.1.0.jar"
