FROM python:3.11-slim

# libs de sistema exigidas pelo OpenCV (dependencia do ultralytics)
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# PyTorch versao CPU (imagem bem menor que a versao com CUDA)
RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Baixa o YOLOv8n pre-treinado ja no build (nao depende de internet em execucao)
RUN python -c "from ultralytics import YOLO; YOLO('yolov8n.pt')"

COPY main.py descricao.py ./
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
