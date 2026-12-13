from descricao import gerar_descricao, pluralizar, posicao_horizontal, traduzir_classe


def test_traduz_classe_conhecida():
    assert traduzir_classe("person") == "pessoa"


def test_classe_desconhecida_passa_sem_alterar():
    assert traduzir_classe("escada") == "escada"


def test_posicao_esquerda_frente_direita():
    assert posicao_horizontal(0, 100, 900) == "à esquerda"
    assert posicao_horizontal(400, 500, 900) == "à frente"
    assert posicao_horizontal(800, 900, 900) == "à direita"


def test_pluralizar():
    assert pluralizar("pessoa", 2) == "pessoas"
    assert pluralizar("mesa de jantar", 2) == "mesas de jantar"
    assert pluralizar("cadeira", 1) == "cadeira"


def test_descricao_vazia():
    assert gerar_descricao([]) == "Nenhum objeto reconhecido no momento."


def test_descricao_agrupa_e_conta():
    objs = [
        {"classe": "pessoa", "posicao": "à frente"},
        {"classe": "pessoa", "posicao": "à frente"},
        {"classe": "cadeira", "posicao": "à esquerda"},
    ]
    assert gerar_descricao(objs) == "Detectado: 2 pessoas à frente; cadeira à esquerda."
