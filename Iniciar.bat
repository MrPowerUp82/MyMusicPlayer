@echo off
setlocal
cd /d "%~dp0"
if not exist "musics" mkdir "musics"
where py >nul 2>&1
if not errorlevel 1 (
    py -3 --version >nul 2>&1
    if not errorlevel 1 (
        py -3 server.py
        if errorlevel 1 pause
        exit /b
    )
)
where python >nul 2>&1
if not errorlevel 1 (
    python --version >nul 2>&1
    if not errorlevel 1 (
        python server.py
        if errorlevel 1 pause
        exit /b
    )
)
echo Python 3 nao encontrado. Instale em https://www.python.org/downloads/windows/
echo Marque a opcao Add Python to PATH e tente novamente.
pause
