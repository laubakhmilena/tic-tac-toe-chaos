# Крестики Нолики Хаос

**Тактическая игра · браузерная демоверсия**

[Играть в браузере](https://laubakhmilena.github.io/tic-tac-toe-chaos/) · [Кейс](https://github.com/laubakhmilena/laubakhmilena/blob/portfolio-design/projects/tic-tac-toe-chaos/README.md) · [Дизайн](https://github.com/laubakhmilena/laubakhmilena/blob/portfolio-design/projects/tic-tac-toe-chaos/SYSTEM_DESIGN.md) · [Видео](https://github.com/laubakhmilena/laubakhmilena/blob/portfolio-design/projects/tic-tac-toe-chaos/media/play.mp4) · [Запуск](#запуск) · [Портфолио](https://github.com/laubakhmilena/laubakhmilena/blob/portfolio-design/README.md)

Я спроектировала четыре режима и связала матчи с ежедневными заданиями питомца. Правила проверяла вручную.

![Игровой процесс на GitHub Pages](https://raw.githubusercontent.com/laubakhmilena/laubakhmilena/portfolio-design/projects/tic-tac-toe-chaos/media/board.jpg)

## Игровое решение

В исчезающем режиме четвёртый знак убирает самый старый у этого игрока. В стратегическом выбранная клетка определяет, на каком малом поле ответит соперник. Одинаковая цель собрать линию требует разных решений.

<details>
<summary>Другие экраны исходной версии</summary>

![Главное меню запущенной игры](docs/screenshots/01-main-menu.webp)

![Стратегический режим: девять связанных полей](docs/screenshots/02-strategic-field.webp)

![Исчезающий режим](docs/screenshots/03-disappearing-mode.webp)

![Бесконечное поле](docs/screenshots/04-infinite-field.webp)

</details>

## Управление

Мышь или касания: выберите режим и нажмите на клетку. В бесконечном режиме поле перемещается и масштабируется.

## Проверка 14 декабря 2026 года

В Node.js прошли 13 проверок правил и 19 проверок прогресса. В демо Codex разыграл семь ходов и выиграл центральное поле. Четыре недостающих изображения питомца для Pages восстановлены из архива последнего релиза.

[Отчёт проекта](QA/TEST_EXECUTION_REPORT.md) · [Общий отчёт](https://github.com/laubakhmilena/laubakhmilena/blob/portfolio-design/projects/QA.md)

Команда для проверки правил и сохранений

```bash
node --test tests/core-game.test.js tests/pet-and-save.test.js
```

[Браузерный набор Python](python_qa_project/README.md)

## Запуск

В корне репозитория выполните `python -m http.server 8000` и откройте `http://localhost:8000/`. Для запуска без платформенного SDK используйте [ветку демоверсии](https://github.com/laubakhmilena/tic-tac-toe-chaos/tree/portfolio-demo). В ней прогресс хранится в браузере. Интеграции Яндекс Игр в демо отключены.

## Файлы проекта

`index.html`, `script.js`, `style.css` — веб-игра; `assets/` — графика; [`QA/`](QA/README.md), `tests/`, `scripts/`, [`python_qa_project/`](python_qa_project/README.md) — проверки и отчёты.

## Автор и лицензия

[Милена Лаубах (laubakhmilena)](https://github.com/laubakhmilena). Отдельная лицензия не указана.
