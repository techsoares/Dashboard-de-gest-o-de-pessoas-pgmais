@echo off
echo.
echo  PGMais - Iniciando servicos...
echo.
echo  Backend  (interno) : http://localhost:3738
echo  Frontend (publico) : http://localhost:3737
echo.

start "PGMais - Backend" cmd /k "cd /d "%~dp0backend" && venv\Scripts\python -m uvicorn main:app --reload --host 0.0.0.0 --port 3738"

timeout /t 3 /nobreak >nul

start "PGMais - Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo  Aguarde ~10 segundos e acesse: http://localhost:3737
echo.
pause
