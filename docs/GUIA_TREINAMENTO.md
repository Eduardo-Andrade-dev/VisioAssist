# Guia prático: treinar o modelo e provar os resultados ao professor

Respostas diretas às perguntas da banca, e onde está a evidência de cada uma:

| Pergunta | Resposta | Onde está a prova |
|---|---|---|
| Qual modelo? | YOLOv8n (Ultralytics), pré-treinado no COCO e ajustado por fine-tuning | `ml/resultados/v1/MODEL_CARD.md` |
| Como foi treinado? | Transfer learning, com os hiperparâmetros e a semente registrados | `MODEL_CARD.md`, `args.yaml`, `results.csv` |
| Onde estão os pesos? | `models/best.pt` (com hash SHA-256 registrado) | `models/`, `MODEL_CARD.md` |
| Qual a acurácia? | Em detecção usa-se mAP, precisão e recall, medidos no conjunto de teste | `metricas.json`, `MODEL_CARD.md` |
| Houve overfitting ou vazamento? | Divisão por cena + curvas treino/validação | `split_report.json`, `results.png` |

> Sobre "acurácia": em detecção de objetos a acurácia clássica não se aplica (exige "verdadeiros negativos", que não existem em caixas). As métricas padrão são **mAP@50**, **mAP@50-95**, **precisão** e **recall**. Diga isso ao professor e mostre essas.

---

## Passo 1: Definir as classes (30 min, grupo todo)

6 a 8 classes, **em português**, relevantes para acessibilidade. Edite `dataset/classes.txt` (a ordem define o ID).
Use nomes iguais aos que a API traduz quando houver equivalência no COCO (`pessoa`, `cadeira`, `mesa`...). Isso permite comparar com o modelo pré-treinado. Classes que o COCO não tem (`porta`, `escada`, `poste`) são justamente as que justificam o fine-tuning.

## Passo 2: Coletar fotos

- Meta: **300 a 400 fotos**, mínimo de **50 instâncias por classe**.
- Varie local, ângulo, distância e luz (dia, noite, ambiente interno e externo).
- **Nome do arquivo = `<cena>_<número>.jpg`**, ex.: `corredor01_001.jpg`. A "cena" é um lugar físico. Isso é obrigatório para a divisão sem vazamento.
- Evite rostos nítidos de terceiros (LGPD). Registre a origem de qualquer foto pública e sua licença.

## Passo 3: Anotar

Use **Roboflow** (online) ou **LabelImg/CVAT**. Desenhe a caixa de cada objeto e exporte no formato **YOLO** (`images/` + `labels/`).

Cuidados com o Roboflow (causam vazamento sem ninguém perceber):
- Exporte **sem augmentation** (o Ultralytics já faz augmentation no treino, só nas imagens de treino).
- Se ele forçar uma divisão treino/validação/teste, junte tudo de volta em `dataset/images` e `dataset/labels` e deixe o `dividir_dataset.py` fazer a divisão por cena.
- Confira se os nomes originais (`corredor01_...`) foram preservados.

Divida a anotação entre os 5 integrantes.

## Passo 4: Dividir por cena

```bash
python ml/dividir_dataset.py --origem dataset --destino dataset_split --classes dataset/classes.txt
```
Gera `dataset_split/{train,val,test}`, `data.yaml` e **`split_report.json`**, com a lista de cenas de cada conjunto e a verificação `sem_sobreposicao_de_cenas: true`. Esse arquivo é a **evidência de ausência de data leakage**. Se algum conjunto ficar sem exemplos de uma classe, o script avisa. Coletem mais fotos dessa classe em cenas variadas.

## Passo 5: Treinar no Google Colab

1. Suba o repositório para o GitHub e abra um notebook novo no Colab (Ambiente de execução → GPU).
2. Células:
```python
!git clone https://github.com/SEU_USUARIO/visioassist.git
%cd visioassist
!pip install -q ultralytics
# se o dataset nao estiver no repo: monte o Drive ou envie um .zip e descompacte em dataset/
!python ml/dividir_dataset.py --origem dataset --destino dataset_split --classes dataset/classes.txt
!python ml/treinar.py --data dataset_split/data.yaml --nome v1 --epochs 50
```
3. Ao final, o Colab mostra as métricas de teste e cria:
```
ml/resultados/v1/
  best.pt                  <- pesos treinados
  metricas.json            <- validação, teste, por classe, velocidade
  MODEL_CARD.md            <- ficha do modelo (hiperparâmetros, ambiente, métricas, hash)
  results.png / results.csv <- curvas de perda e métricas por época
  confusion_matrix.png
models/best.pt             <- cópia usada pela API
```
4. Baixe a pasta `ml/resultados/v1` e `models/best.pt` e faça commit no repositório. **Salve também o notebook do Colab com as saídas executadas** (Arquivo → Baixar .ipynb): é a prova do treino.

Se o modelo for ruim na primeira vez: mais fotos nas classes fracas (veja a tabela por classe no `MODEL_CARD.md`), mais variedade de cenas, ou mais épocas. Nunca ajuste nada olhando o conjunto de **teste**. Ele é avaliado uma vez ao final.

## Passo 6: Testes de ML (evidências exigidas pela Av2)

```bash
# Robustez: ruído, desfoque, pouca/muita luz, compressão
python ml/robustez.py --pesos models/best.pt --teste dataset_split/test --classes dataset/classes.txt

# Regressão: o modelo novo (v2) nao pode piorar em relação ao v1
python ml/regressao.py --baseline ml/resultados/v1/metricas.json --novo ml/resultados/v2/metricas.json

# Testes unitários (rodam sem GPU)
cd ml && python -m pytest -q
```
Guarde prints dos resultados: o professor pediu "evidência dos testes".

## Passo 7: Experimento comparativo (YOLO × Gemini)

```bash
pip install google-genai matplotlib
export GEMINI_API_KEY=sua_chave
python experimentos/comparar_modelos.py --teste dataset_split/test --classes dataset/classes.txt --pesos models/best.pt
```
Gera `resultados_comparacao/comparacao.json` e `comparacao.png` com precisão, recall e F1 por **presença de classe** e a latência de cada modelo. É por presença (e não mAP) porque o Gemini não devolve caixas. O resultado esperado, a confirmar com os seus dados, é que o YOLO ajustado vença nas classes que o COCO não tem. **Reporte o que sair, mesmo que o Gemini ganhe em alguma classe**: a análise honesta vale mais que o resultado bonito.

## Passo 8: Colocar o modelo para rodar

```bash
MODELO_PATH=models/best.pt docker compose up --build
```
API em `http://localhost:8000/docs`, n8n em `http://localhost:5678` (importe `n8n/workflow_n8n_yolo.json`).

---

## O que mostrar ao professor (roteiro de 3 minutos)

1. **Repositório**: estrutura (`ml/`, `backend/`, `models/`) e o README.
2. **`MODEL_CARD.md`**: "Modelo, dados, hiperparâmetros, hash dos pesos e métricas, tudo registrado."
3. **`results.png`**: "A perda de treino e de validação caem juntas. Se a validação subisse enquanto o treino desce, seria overfitting."
4. **`split_report.json`**: "Dividimos por cena para evitar vazamento."
5. **Tabela de métricas no teste** e **matriz de confusão**: onde o modelo erra.
6. **Comparação** baseline × ajustado × Gemini e **tabela de robustez**.
7. **Demo ao vivo** no celular, com o vídeo gravado como reserva.

## Respostas prontas

- *"Os pesos foram treinados por vocês?"* → "Partimos dos pesos do YOLOv8n no COCO e os ajustamos com nosso dataset de N imagens. O arquivo final é `models/best.pt`, com hash no model card."
- *"Como sabem que não houve overfitting?"* → "Pelas curvas de treino e validação, pelo early stopping e porque o teste foi separado por cena e avaliado só uma vez."
- *"Por que mAP e não acurácia?"* → "Em detecção, cada imagem tem vários objetos e posições. O mAP mede a qualidade das caixas e das classes juntas."
- *"Os números são bons?"* → Diga os números reais. Se o recall de alguma classe for baixo, diga qual, por quê (poucos exemplos?) e o plano de melhoria.

## O que NÃO fazer

- Não escrever métricas no relatório que não saíram do `metricas.json`.
- Não avaliar no conjunto de teste durante o desenvolvimento.
- Não colocar fotos da mesma cena em conjuntos diferentes.
- Não dizer que o YOLO base foi "treinado por nós": ele é pré-treinado; o que vocês fizeram foi o ajuste.
