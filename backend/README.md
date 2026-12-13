# VisioAssist - Back-end (FastAPI + YOLO)

## Rodar
    pip install -r requirements.txt
    uvicorn main:app --host 0.0.0.0 --port 8000
Swagger: http://localhost:8000/docs

## Trocar para o modelo treinado pelo grupo
    MODELO_PATH=best.pt uvicorn main:app --host 0.0.0.0 --port 8000
(sem a variavel, usa o yolov8n.pt pre-treinado)

## Testar com uma foto
    curl -F "imagem=@foto.jpg" http://localhost:8000/api/v1/detect

## Testes
    python -m pytest -q
