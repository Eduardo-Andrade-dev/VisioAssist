"""Testes de API. O modelo YOLO e substituido por um falso (mock), para os
testes rodarem rapido e sem GPU/pesos. Valida o contrato, nao a acuracia."""
import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

import main


class CaixaFalsa:
    def __init__(self, xyxy, cls, conf):
        self.xyxy, self.cls, self.conf = [xyxy], cls, conf


class ResultadoFalso:
    boxes = [CaixaFalsa([10, 20, 100, 200], 0, 0.91),
             CaixaFalsa([500, 50, 600, 300], 56, 0.77)]


class ModeloFalso:
    names = {0: "person", 56: "chair"}

    def predict(self, img, conf, verbose):
        return [ResultadoFalso()]


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(main, "obter_modelo", lambda: ModeloFalso())
    return TestClient(main.app)


def imagem_bytes(formato="JPEG"):
    buf = io.BytesIO()
    Image.new("RGB", (640, 480), "white").save(buf, formato)
    return buf.getvalue()


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_detect_retorna_contrato(client):
    r = client.post("/api/v1/detect", files={"imagem": ("f.jpg", imagem_bytes(), "image/jpeg")})
    assert r.status_code == 200
    corpo = r.json()
    assert set(corpo) == {"objetos", "descricao", "tempo_ms"}
    assert corpo["objetos"][0]["classe"] == "pessoa"
    assert corpo["objetos"][0]["posicao"] == "à esquerda"
    assert "cadeira" in corpo["descricao"]


def test_formato_invalido_415(client):
    r = client.post("/api/v1/detect", files={"imagem": ("a.txt", b"oi", "text/plain")})
    assert r.status_code == 415


def test_imagem_corrompida_400(client):
    r = client.post("/api/v1/detect", files={"imagem": ("f.jpg", b"nao e imagem", "image/jpeg")})
    assert r.status_code == 400


def test_imagem_grande_413(client):
    grande = b"0" * (main.TAMANHO_MAXIMO + 1)
    r = client.post("/api/v1/detect", files={"imagem": ("f.jpg", grande, "image/jpeg")})
    assert r.status_code == 413
