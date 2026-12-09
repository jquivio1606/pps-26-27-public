@echo off
REM Auditoria automatizada de dependencias (wrapper de PowerShell)
powershell -ExecutionPolicy Bypass -File "%~dp0audit-dependencies.ps1" %*
exit /b %ERRORLEVEL%
