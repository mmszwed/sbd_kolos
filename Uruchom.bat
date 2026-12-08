@echo off
setlocal
pushd "%~dp0" || exit /b 1

if not exist "dist\index.html" (
    echo Brakuje pliku dist\index.html. Rozpakuj caly folder quiz-sql.
    pause
    popd
    exit /b 1
)

py -3 -c "import sys; sys.exit(sys.version_info < (3, 8))" >nul 2>&1
if not errorlevel 1 (
    set "QUIZ_PY_CMD=py -3"
) else (
    python -c "import sys; sys.exit(sys.version_info < (3, 8))" >nul 2>&1
    if errorlevel 1 (
        echo Zainstaluj Python 3 z https://www.python.org/downloads/windows/
        echo Podczas instalacji wlacz opcje Add Python to PATH.
        pause
        popd
        exit /b 1
    )
    set "QUIZ_PY_CMD=python"
)

echo Quiz SQL: http://localhost:8765/
echo Aby zatrzymac serwer, nacisnij Ctrl+C.
%QUIZ_PY_CMD% -c "from functools import partial; from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; from threading import Timer; import webbrowser; server = ThreadingHTTPServer(('127.0.0.1', 8765), partial(SimpleHTTPRequestHandler, directory='dist')); Timer(0.1, webbrowser.open, args=('http://localhost:8765/',)).start(); server.serve_forever()"
set "QUIZ_EXIT_CODE=%ERRORLEVEL%"
if not "%QUIZ_EXIT_CODE%"=="0" if not "%QUIZ_EXIT_CODE%"=="130" if not "%QUIZ_EXIT_CODE%"=="-1073741510" (
    echo Jesli port 8765 jest zajety, zamknij poprzednie okno z quizem.
    pause
)
popd
exit /b %QUIZ_EXIT_CODE%
