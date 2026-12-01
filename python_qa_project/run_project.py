from pathlib import Path
import subprocess, sys
ROOT=Path(__file__).resolve().parent
result=subprocess.run([sys.executable,'-m','pytest','-q','--tb=short',str(ROOT/'tests')],cwd=ROOT)
if result.returncode not in (0,1):
    raise SystemExit(result.returncode)
subprocess.run([sys.executable,str(ROOT/'analysis.py')],cwd=ROOT,check=True)
subprocess.run([sys.executable,str(ROOT/'execute_notebook.py')],cwd=ROOT,check=True)
raise SystemExit(result.returncode)
