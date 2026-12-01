from pathlib import Path
import nbformat
from nbclient import NotebookClient
root=Path(__file__).resolve().parent
path=root/'qa_analysis.ipynb'
nb=nbformat.read(path,as_version=4)
NotebookClient(nb, timeout=600, kernel_name='python3', resources={'metadata':{'path':str(root)}}).execute()
nbformat.write(nb,path)
print('Блокнот выполнен:',path)
