from pathlib import Path
import pandas as pd
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT=Path(__file__).resolve().parent
REQUIRED=['run_id','timestamp','test_id','test_name','category','mode','priority','status','duration_sec','expected_result','actual_result','error_message','screenshot_path']

def load_latest():
    paths=sorted((ROOT/'results').glob('*/results.csv'))
    if not paths: raise FileNotFoundError('Сначала запустите тесты: python run_project.py')
    csv=pd.read_csv(paths[-1],encoding='utf-8-sig')
    json=pd.read_json(paths[-1].with_suffix('.json'))
    missing=set(REQUIRED)-set(csv.columns)
    if missing or set(REQUIRED)-set(json.columns): raise ValueError(f'Отсутствуют поля: {missing}')
    if len(csv)!=len(json): raise ValueError('CSV и JSON содержат разное число записей')
    csv['duration_sec']=pd.to_numeric(csv['duration_sec'],errors='coerce')
    for col in ['category','mode','priority','error_message','screenshot_path']:
        csv[col]=csv[col].fillna('Не указано')
    return csv, json, paths[-1]

def charts(df):
    out=ROOT/'charts';out.mkdir(exist_ok=True)
    plt.rcParams.update({'font.family':'DejaVu Sans','axes.titlesize':13,'figure.dpi':130})
    labels={'passed':'Успешно','failed':'Ошибка','skipped':'Пропуск'}
    def save(name):
        plt.tight_layout();plt.savefig(out/name,bbox_inches='tight');plt.close()
    counts=df.status.value_counts().reindex(['passed','failed','skipped'],fill_value=0)
    counts.rename(index=labels).plot.bar(color=['#7055d7','#ee708a','#a4a8ba'],rot=0,title='Результаты проверок');plt.ylabel('Количество тестов');save('01_status.png')
    pd.crosstab(df['mode'],df['status']).reindex(columns=['passed','failed'],fill_value=0).rename(columns=labels).plot.bar(color=['#7055d7','#ee708a'],rot=0,title='Результаты по режимам');plt.xlabel('Режим');plt.ylabel('Количество тестов');save('02_modes.png')
    (df.assign(passed=df.status.eq('passed')).groupby('category')['passed'].mean()*100).sort_values().plot.barh(color='#7055d7',title='Доля успешных проверок по категориям');plt.xlabel('Доля успешных, %');plt.xlim(0,100);save('03_categories.png')
    df.groupby('category').duration_sec.mean().sort_values().plot.barh(color='#76a9e3',title='Среднее время по категориям');plt.xlabel('Секунды');save('04_duration_category.png')
    df.nlargest(10,'duration_sec').sort_values('duration_sec').plot.barh(x='test_id',y='duration_sec',legend=False,color='#7055d7',title='Десять самых долгих проверок');plt.xlabel('Секунды');plt.ylabel('Тест');save('05_slowest.png')
    df.duration_sec.dropna().plot.hist(bins=min(10,max(3,len(df)//2)),color='#76a9e3',edgecolor='white',title='Распределение времени');plt.xlabel('Секунды');plt.ylabel('Количество тестов');save('06_histogram.png')
    allpaths=sorted((ROOT/'results').glob('*/results.csv'))
    if len(allpaths)>1:
        history=pd.concat([pd.read_csv(p,encoding='utf-8-sig') for p in allpaths],ignore_index=True)
        rates=history.assign(success=history.status.eq('passed')).groupby('run_id',sort=True).success.mean()*100
        rates.plot(marker='o',color='#7055d7',title='Доля успешных проверок по запускам');plt.ylabel('Успешные, %');plt.xlabel('Запуск');plt.xticks(rotation=35,ha='right');plt.ylim(0,105);save('07_history.png')
    return out

if __name__=='__main__':
    df,_,path=load_latest(); charts(df)
    print(f'{path}: {len(df)} тестов, успешно {df.status.eq("passed").sum()}')
