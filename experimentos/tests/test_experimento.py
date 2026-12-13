from comparar_modelos import interpretar_resposta, ler_verdade
from metricas_presenca import avaliar_presenca

CLASSES = ["pessoa", "porta", "escada"]


def test_metricas_presenca_valores():
    verdade = [{"pessoa", "porta"}, {"pessoa"}, set(), {"escada"}, {"porta"}]
    previsto = [{"pessoa"}, {"pessoa", "porta"}, set(), set(), {"porta"}]
    r = avaliar_presenca(verdade, previsto, CLASSES)
    assert r["por_classe"]["pessoa"] == {"precisao": 1.0, "recall": 1.0, "f1": 1.0, "suporte": 2}
    assert r["por_classe"]["porta"]["precisao"] == 0.5 and r["por_classe"]["porta"]["recall"] == 0.5
    assert r["por_classe"]["escada"]["recall"] == 0.0
    assert 0 <= r["macro"]["f1"] <= 1


def test_interpretar_resposta_valida_e_filtra():
    ok, valido = interpretar_resposta('{"classes": ["pessoa", "banana"]}', CLASSES)
    assert valido and ok == {"pessoa"}


def test_interpretar_resposta_invalida():
    ok, valido = interpretar_resposta("desculpe, nao consigo", CLASSES)
    assert not valido and ok == set()


def test_ler_verdade(tmp_path):
    (tmp_path / "images").mkdir()
    (tmp_path / "labels").mkdir()
    (tmp_path / "images" / "a_1.jpg").write_bytes(b"x")
    (tmp_path / "labels" / "a_1.txt").write_text("0 .5 .5 .1 .1\n1 .2 .2 .1 .1\n")
    (tmp_path / "images" / "a_2.jpg").write_bytes(b"x")
    imagens, verdade = ler_verdade(tmp_path, CLASSES)
    assert verdade == [{"pessoa", "porta"}, set()]
