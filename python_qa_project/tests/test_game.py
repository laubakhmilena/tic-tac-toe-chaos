import csv
from pathlib import Path
import pytest
from playwright.sync_api import expect

with (Path(__file__).resolve().parents[1] / 'data/scenarios.csv').open(encoding='utf-8-sig', newline='') as f:
    CASES = list(csv.DictReader(f))

def start(page, mode='classic'):
    page.locator('#playBtn').click()
    page.locator(f'[data-mode="{mode}"]').click()
    page.locator('[data-opponent="friend"]').click()
    page.locator('#startMatchBtn').click()
    if mode != 'classic':
        page.locator('[data-rules-ack]').click(timeout=5000)
    page.wait_for_function('!inputLocked')
    expect(page.locator('#gameScreen')).to_have_class(__import__('re').compile('is-active'))

def cell(page, i): return page.locator(f'[data-cell="{i}"]')
def play(page, moves):
    for i in moves: cell(page,i).click()

@pytest.mark.parametrize('case', CASES, ids=lambda c:c['test_id'])
def test_csv_outcomes(page, case):
    start(page)
    play(page, map(int,case['moves'].split()))
    if case['expected_result']=='draw':
        expect(page.locator('#modalTitle')).to_have_text('Ничья')
    else:
        expect(page.locator('#modalTitle')).to_have_text('Победа!')
        assert page.evaluate('game.result') == case['expected_result']
        assert page.evaluate('game.winningLine.length') == 3

def test_home_and_modes(page):
    expect(page.locator('#homeScreen')).to_be_visible()
    page.locator('#playBtn').click()
    expect(page.locator('#modesScreen [data-mode]')).to_have_count(4)

@pytest.mark.parametrize('mode', ['classic','strategic','infinite','disappearing'])
def test_start_each_mode(page, mode):
    start(page, mode)
    assert page.evaluate('game.mode') == mode
    assert page.evaluate('game.turn') == 'X'

def test_first_and_second_turn(page):
    start(page); cell(page,0).click()
    assert cell(page,0).get_attribute('data-player') == 'X'
    assert page.evaluate('game.turn') == 'O'
    cell(page,1).click()
    assert cell(page,1).get_attribute('data-player') == 'O'
    assert page.evaluate('game.turn') == 'X'

def test_occupied_cell_disabled(page):
    start(page); cell(page,0).click()
    expect(cell(page,0)).to_be_disabled()
    assert page.evaluate('game.moveCount') == 1

def test_restart_clears_board(page):
    start(page); cell(page,0).click()
    page.locator('#gameScreen [data-action="restart"]').click()
    page.locator('[data-confirm-restart]').click()
    assert page.evaluate('game.board.every(x => x === "") && game.moveCount === 0 && game.turn === "X"')

def test_disappearing_oldest_removed(page):
    start(page,'disappearing'); play(page,[0,1,2,4,3,5,7])
    expect(cell(page,7)).to_have_attribute('data-player','X',timeout=3000)
    assert page.evaluate('game.board[0]') == ''
    assert page.evaluate('game.queues.X') == [2,3,7]

def test_strategic_destination(page):
    start(page,'strategic')
    page.locator('[data-mini="0"][data-mini-cell="4"]').click()
    assert page.evaluate('game.activeMini') == 4
    expect(page.locator('[data-mini="1"][data-mini-cell="0"]')).to_be_disabled()
    expect(page.locator('[data-mini="4"][data-mini-cell="0"]')).to_be_enabled()

def test_infinite_keyboard_move(page):
    start(page,'infinite'); canvas=page.locator('#infiniteCanvas'); canvas.focus(); canvas.press('Enter')
    assert page.evaluate('game.moves.get("0,0")') == 'X'
    assert page.evaluate('game.turn') == 'O'

def test_infinite_five_win(page):
    start(page,'infinite')
    # Вызываем публичную обработку хода в контексте страницы: координаты задаются явно.
    for x,y in [(0,0),(0,1),(1,0),(1,1),(2,0),(2,1),(3,0),(3,1),(4,0)]:
        page.evaluate('([x,y]) => makeInfiniteMove(x,y)', [x,y])
    assert page.evaluate('game.result') == 'X'
    expect(page.locator('#modalTitle')).to_have_text('Победа!')

def test_settings_persist_after_reload(page):
    page.locator('#homeScreen [data-action="settings"]').click()
    toggle=page.locator('[data-setting="soundEnabled"]'); before=toggle.get_attribute('aria-checked'); toggle.click()
    after=toggle.get_attribute('aria-checked'); assert after != before
    page.reload(); page.locator('body[data-ready="true"]').wait_for()
    page.locator('#homeScreen [data-action="settings"]').click()
    expect(page.locator('[data-setting="soundEnabled"]')).to_have_attribute('aria-checked',after)

def test_themes_initially_locked(page):
    page.locator('#homeScreen [data-action="themes"]').click()
    assert page.evaluate('save.unlockedThemes') == ['classic']
    assert page.evaluate('save.selectedTheme') == 'classic'

def test_pet_stroke(page):
    page.locator('#petHomeButton').click()
    expect(page.locator('#petScreen')).to_be_visible()
    page.locator('[data-pet-action="pet"]').click()
    assert page.locator('#petReaction').inner_text() != 'Я всегда рядом!'

def test_strategic_save_reload(page):
    start(page,'strategic'); page.locator('[data-mini="0"][data-mini-cell="4"]').click()
    data=page.evaluate('JSON.parse(localStorage.getItem("ticTacToeChaosSave"))')
    assert data['unfinished']['strategic']['boards'][0][4] == 'X'
    page.reload(); page.locator('body[data-ready="true"]').wait_for()
    assert page.evaluate('save.unfinished.strategic.boards[0][4]') == 'X'

def test_finished_match_updates_stats(page):
    start(page); play(page,[0,3,1,4,2])
    assert page.evaluate('save.totalGamesPlayed') == 1
    assert page.evaluate('JSON.parse(localStorage.getItem("ticTacToeChaosSave")).totalGamesPlayed') == 1
