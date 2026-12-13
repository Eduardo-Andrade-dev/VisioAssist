"""Logica de negocio do VisioAssist: traducao, posicao e descricao em portugues.
Sem dependencia de ML, para ser facil de testar (testes unitarios)."""

TRADUCAO_CLASSES = {
    "person": "pessoa", "bicycle": "bicicleta", "car": "carro", "motorcycle": "moto",
    "airplane": "avião", "bus": "ônibus", "train": "trem", "truck": "caminhão",
    "boat": "barco", "traffic light": "semáforo", "fire hydrant": "hidrante",
    "stop sign": "placa de pare", "parking meter": "parquímetro", "bench": "banco",
    "bird": "pássaro", "cat": "gato", "dog": "cachorro", "horse": "cavalo",
    "sheep": "ovelha", "cow": "vaca", "elephant": "elefante", "bear": "urso",
    "zebra": "zebra", "giraffe": "girafa", "backpack": "mochila",
    "umbrella": "guarda-chuva", "handbag": "bolsa", "tie": "gravata",
    "suitcase": "mala", "frisbee": "frisbee", "skis": "esqui",
    "snowboard": "snowboard", "sports ball": "bola", "kite": "pipa",
    "baseball bat": "taco de beisebol", "baseball glove": "luva de beisebol",
    "skateboard": "skate", "surfboard": "prancha de surfe",
    "tennis racket": "raquete de tênis", "bottle": "garrafa",
    "wine glass": "taça de vinho", "cup": "copo", "fork": "garfo",
    "knife": "faca", "spoon": "colher", "bowl": "tigela", "banana": "banana",
    "apple": "maçã", "sandwich": "sanduíche", "orange": "laranja",
    "broccoli": "brócolis", "carrot": "cenoura", "hot dog": "cachorro-quente",
    "pizza": "pizza", "donut": "rosquinha", "cake": "bolo", "chair": "cadeira",
    "couch": "sofá", "potted plant": "planta em vaso", "bed": "cama",
    "dining table": "mesa de jantar", "toilet": "vaso sanitário", "tv": "televisão",
    "laptop": "notebook", "mouse": "mouse", "remote": "controle remoto",
    "keyboard": "teclado", "cell phone": "celular", "microwave": "micro-ondas",
    "oven": "forno", "toaster": "torradeira", "sink": "pia",
    "refrigerator": "geladeira", "book": "livro", "clock": "relógio",
    "vase": "vaso", "scissors": "tesoura", "teddy bear": "urso de pelúcia",
    "hair drier": "secador de cabelo", "toothbrush": "escova de dente",
}


def traduzir_classe(nome):
    """Traduz classes do COCO. Classes de um modelo ajustado (ja em portugues)
    nao estao no dicionario e passam sem alteracao."""
    return TRADUCAO_CLASSES.get(nome, nome)


def posicao_horizontal(x1, x2, largura):
    centro = (x1 + x2) / 2
    if centro < largura / 3:
        return "à esquerda"
    if centro > 2 * largura / 3:
        return "à direita"
    return "à frente"


def pluralizar(classe, qtd):
    if qtd == 1:
        return classe
    palavras = classe.split(" ")
    p = palavras[0]
    if p.endswith("s"):
        pl = p
    elif p.endswith("m"):
        pl = p[:-1] + "ns"
    elif p.endswith(("r", "z")):
        pl = p + "es"
    elif p.endswith("l"):
        pl = p[:-1] + "is"
    else:
        pl = p + "s"
    palavras[0] = pl
    return " ".join(palavras)


def gerar_descricao(objetos):
    """objetos: lista de dicts com as chaves 'classe' e 'posicao'."""
    if not objetos:
        return "Nenhum objeto reconhecido no momento."
    contagem = {}
    for obj in objetos:
        chave = (obj["classe"], obj["posicao"])
        contagem[chave] = contagem.get(chave, 0) + 1
    partes = []
    for (classe, posicao), qtd in contagem.items():
        sujeito = classe if qtd == 1 else f"{qtd} {pluralizar(classe, qtd)}"
        partes.append(f"{sujeito} {posicao}")
    return "Detectado: " + "; ".join(partes) + "."
