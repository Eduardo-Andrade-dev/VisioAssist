"""VisioAssist - API de deteccao de objetos (FastAPI + YOLO).

Executar:  uvicorn main:app --host 0.0.0.0 --port 8000
Docs interativas (Swagger): http://localhost:8000/docs
"""
import io
import os
import time

from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError

from descricao import gerar_descricao, posicao_horizontal, traduzir_classe

# Trocar o modelo = mudar esta variavel (ex.: MODELO_PATH=best.pt)
MODELO_PATH = os.getenv("MODELO_PATH", "yolov8n.pt")
CONFIANCA_MINIMA = float(os.getenv("CONFIANCA_MINIMA", "0.4"))
TAMANHO_MAXIMO = 5 * 1024 * 1024  # 5 MB
TIPOS_ACEITOS = {"image/jpeg", "image/png"}

app = FastAPI(title="VisioAssist API", version="1.0.0")
_modelo = None


def obter_modelo():
    """Carrega o YOLO uma unica vez (carregamento preguicoso)."""
    global _modelo
    if _modelo is None:
        from ultralytics import YOLO
        _modelo = YOLO(MODELO_PATH)
    return _modelo


@app.get("/health")
def health():
    return {"status": "ok", "modelo": MODELO_PATH}


@app.post("/api/v1/detect")
async def detectar(imagem: UploadFile = File(...)):
    if imagem.content_type not in TIPOS_ACEITOS:
        raise HTTPException(415, "Formato não suportado. Envie JPEG ou PNG.")
    conteudo = await imagem.read()
    if len(conteudo) > TAMANHO_MAXIMO:
        raise HTTPException(413, "Imagem maior que 5 MB.")
    try:
        img = Image.open(io.BytesIO(conteudo)).convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "Arquivo de imagem inválido ou corrompido.")

    modelo = obter_modelo()
    inicio = time.time()
    resultado = modelo.predict(img, conf=CONFIANCA_MINIMA, verbose=False)[0]
    tempo_ms = round((time.time() - inicio) * 1000, 1)

    objetos = []
    for caixa in resultado.boxes:
        x1, y1, x2, y2 = [float(v) for v in caixa.xyxy[0]]
        objetos.append({
            "classe": traduzir_classe(modelo.names[int(caixa.cls)]),
            "confianca": round(float(caixa.conf), 3),
            "posicao": posicao_horizontal(x1, x2, img.width),
            "bbox": [int(x1), int(y1), int(x2), int(y2)],
        })

    return {"objetos": objetos, "descricao": gerar_descricao(objetos), "tempo_ms": tempo_ms}
