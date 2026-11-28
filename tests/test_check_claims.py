"""python -I -m pytest tests -q   (from siboltrack-pitch/)"""
import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('check_claims', ROOT / 'scripts' / 'check_claims.py')
cc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cc)


def bad(text):
    return cc.find_problems(text)


def test_em_dash_is_caught():
    assert bad('Survival — confirmed')


def test_tamper_proof_is_caught_but_not_tamper_proof_passes():
    assert bad('Every photo is tamper-proof.')
    assert not bad('Tamper-evident, not tamper-proof: any change breaks the seal.')


def test_fully_offline_is_caught():
    assert bad('It is 100% offline.')
    assert bad('fully offline app')


def test_ai_deciding_is_caught():
    assert bad('The AI decides the status.')
    assert bad('AI confirms the tree is dead')
    assert not bad('AI suggests. People decide.')
    assert not bad('The AI never declares a tree dead, missing or established.')


def test_accuracy_claim_is_caught():
    assert bad('94% accuracy on seedlings')
    assert bad('accuracy of 91%')
    assert not bad('Eval pending: accuracy on labelled seedling photos')


def test_clean_text_passes():
    assert not bad('Every seedling, accounted for. Balikan ang bawat punla.')
