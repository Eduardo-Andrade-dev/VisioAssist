# Pesos do modelo

- `best.pt` = pesos do modelo treinado pelo grupo (gerado por `ml/treinar.py`, usado pela API).
- Sem ele, a API usa o `yolov8n.pt` pre-treinado (baseline).
- Metadados do treino, hash SHA-256 e metricas: `ml/resultados/<versao>/MODEL_CARD.md` e `metricas.json`.
- O arquivo tem poucos MB (YOLOv8n): pode ser versionado no Git ou anexado a um Release do GitHub.
