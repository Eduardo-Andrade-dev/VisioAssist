# VisioAssist

Tecnologia assistiva que descreve **por voz, em português**, os objetos que uma câmera enxerga, pensada para pessoas cegas ou com baixa visão.

> **Status: protótipo acadêmico em desenvolvimento.**
> O dataset próprio e o ajuste fino do modelo ainda não foram concluídos, e não houve testes com usuários.
> O VisioAssist **não substitui** bengala, cão-guia ou outros recursos de orientação: as detecções podem falhar.

Projeto de **Análise e Desenvolvimento de Sistemas (Uninassau)**, desenvolvido para as disciplinas de *Machine Learning* e *Engenharia de Requisitos, Teste e Qualidade de Software*.

---

## Sobre o projeto

Tarefas do dia a dia, como reconhecer objetos, identificar obstáculos e se orientar em lugares desconhecidos, dependem da interpretação do ambiente. A bengala longa e o cão-guia ajudam na mobilidade, mas não dizem o que cada objeto é.

O VisioAssist recebe uma foto, detecta os objetos com **YOLOv8n**, calcula a posição de cada um (à esquerda, à frente ou à direita) e devolve uma descrição em português, por exemplo:

> `Detectado: 2 pessoas à frente; cadeira à esquerda.`

Essa descrição é narrada por voz na interface.

## Status atual

| Parte | Situação |
|---|---|
| API FastAPI (`/health`, `/api/v1/detect`) com YOLOv8n pré-treinado | Implementada |
| Descrição em português com posição dos objetos | Implementada |
| Fluxo n8n (webhook → API → resposta) | Implementado |
| Interface web (`Frontend/index.html`): tira a foto, envia ao n8n e fala a descrição | Implementada |
| App mobile (`Mobile/`, Expo / React Native) | Protótipo em teste |
| Scripts de divisão do dataset, treino, avaliação, robustez, regressão e comparação | Escritos; ainda não executados com dados reais |
| Testes automatizados | 21 testes passando (ver [Testes](#testes)) |
| Dataset próprio e ajuste fino do YOLOv8n | **Em andamento** |
| Métricas do modelo ajustado (mAP, precisão, recall) | **Ainda não disponíveis** |
| Testes de usabilidade com pessoas cegas ou com baixa visão | **Não realizados** |

## Como funciona

```
Interface web (HTML)  /  App mobile
        │  foto (multipart/form-data, campo "data")
        ▼
   Webhook do n8n ──► API FastAPI  POST /api/v1/detect ──► YOLOv8n (Ultralytics)
        ▲                          │
        └──── JSON { objetos, descricao, tempo_ms } ◄──────┘
        │
        ▼  campo "descricao"
   Narração por voz (pt-BR)
```

1. A interface captura a foto e envia ao webhook do n8n.
2. O n8n repassa o arquivo à API no campo `imagem`.
3. A API valida o arquivo (JPEG ou PNG, até 5 MB) e roda a detecção.
4. A lógica de negócio traduz as classes, calcula a posição horizontal e monta a descrição.
5. O n8n devolve o JSON e a interface fala o texto do campo `descricao`.

## Tecnologias

Python 3.11 · FastAPI · Ultralytics YOLOv8n · PyTorch (CPU) · Pillow · n8n · Docker e Docker Compose · HTML/JavaScript (Web Speech API) · Expo / React Native (protótipo) · pytest

## Estrutura do repositório

```
.
├── backend/          API FastAPI, lógica da descrição, Dockerfile e testes
├── Frontend/         Interface web (index.html)
├── Mobile/           Protótipo do app (Expo / React Native)
├── n8n/              Fluxo de automação (JSON para importar no n8n)
├── ml/               Divisão do dataset por cena, treino, robustez e regressão
├── experimentos/     Comparação entre modelos (YOLO pré-treinado × ajustado × Gemini)
├── dataset/          Classes-alvo (classes.txt) e instruções do formato dos dados
├── models/           Local dos pesos treinados (best.pt)
├── docs/             Guia de treinamento
└── docker-compose.yml
```

## Como executar

### Pré-requisitos
Docker e Docker Compose, **ou** Python 3.11+.

### Com Docker (API + n8n)
```bash
docker compose up --build
```
- API: <http://localhost:8000> (documentação interativa em `/docs`)
- n8n: <http://localhost:5678>

Na primeira construção, a imagem baixa o PyTorch (versão CPU) e o `yolov8n.pt`, então pode demorar.

### Sem Docker
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Testar a API sem a interface
```bash
curl -F "imagem=@foto.jpg" http://localhost:8000/api/v1/detect
```
No Windows, use `curl.exe`. Também dá para testar pelo Swagger em <http://localhost:8000/docs>.

### Usar os pesos treinados pelo grupo
Quando o treino terminar, coloque o arquivo em `models/best.pt` e rode:
```bash
MODELO_PATH=models/best.pt docker compose up
```
Sem essa variável, a API usa o `yolov8n.pt` pré-treinado no COCO.

### Configurar o n8n
1. Em <http://localhost:5678>, importe `n8n/VisioAssist - n8n API YOLO.json` e **ative** o fluxo.
2. No nó **API YOLO (VisioAssist)**, ajuste a URL da API:
   - n8n no mesmo `docker compose`: `http://api:8000/api/v1/detect`
   - n8n Cloud: a URL **pública** da API (por exemplo, via túnel). A nuvem não enxerga `localhost`.
3. O fluxo espera a foto no campo `data` e a envia à API no campo `imagem`.
4. Copie a URL de **produção** do webhook (`.../webhook/...`, e não `/webhook-test/`).

### Interface web
1. Em `Frontend/index.html`, ajuste a constante `webhookUrl` para a URL do seu webhook.
2. Abra o arquivo no navegador. A câmera só é liberada em `localhost` ou em página HTTPS.
3. Toque no botão: a foto é enviada e a descrição é falada.

### App mobile (protótipo)
O passo a passo está em [`Mobile/README.md`](Mobile/README.md). O app usa o mesmo webhook da interface web e depende do Expo Go.

## API

| Método | Rota | Descrição | Respostas de erro |
|---|---|---|---|
| GET | `/health` | Estado da API e modelo carregado | — |
| POST | `/api/v1/detect` | Recebe uma imagem (campo `imagem`) e devolve as detecções | 400 (arquivo corrompido), 413 (maior que 5 MB), 415 (formato não suportado) |

Exemplo de resposta de `POST /api/v1/detect`:
```json
{
  "objetos": [
    { "classe": "cadeira", "confianca": 0.91, "posicao": "à esquerda", "bbox": [10, 20, 100, 200] }
  ],
  "descricao": "Detectado: cadeira à esquerda.",
  "tempo_ms": 120.4
}
```
A posição pode ser `à esquerda`, `à frente` ou `à direita`. Variáveis de ambiente: `MODELO_PATH` (padrão `yolov8n.pt`) e `CONFIANCA_MINIMA` (padrão `0.4`).

## Dataset, treino e avaliação

As classes-alvo estão em [`dataset/classes.txt`](dataset/classes.txt): **pessoa, porta, escada, cadeira, mesa e poste**. Porta, escada e poste não fazem parte das classes padrão do COCO; por isso o ajuste fino do YOLOv8n é necessário.

O pipeline previsto (passo a passo em [`docs/GUIA_TREINAMENTO.md`](docs/GUIA_TREINAMENTO.md)):

1. `ml/dividir_dataset.py`: divide o dataset em treino, validação e teste **por cena** (70/15/15, semente 42), para evitar vazamento de dados.
2. `ml/treinar.py`: ajuste fino do YOLOv8n e avaliação no conjunto de teste (mAP@50, mAP@50-95, precisão, recall e matriz de confusão). Recomenda-se rodar no Google Colab com GPU.
3. `ml/robustez.py`: avalia o modelo com ruído, desfoque, pouca luz, muita luz e compressão JPEG.
4. `ml/regressao.py`: falha se um novo treino piorar mAP@50 ou recall além da tolerância (0,02).
5. `experimentos/comparar_modelos.py`: compara YOLO pré-treinado, YOLO ajustado e, opcionalmente, o Gemini.

Esses scripts já têm testes das funções auxiliares, mas **ainda não foram executados com o dataset real**, porque ele está em coleta e anotação.

## Testes

```bash
cd backend && python -m pytest -q       # 11 testes
cd ml && python -m pytest -q            # 6 testes
cd experimentos && python -m pytest -q  # 4 testes
```

Os testes da API usam um modelo simulado (mock): eles validam o contrato e o tratamento de erros, **não a precisão do modelo** em imagens reais.

## Limitações e uso responsável

- O modelo atual é o YOLOv8n pré-treinado no COCO, ainda não ajustado com imagens próprias.
- O sistema pode deixar de detectar obstáculos ou classificar objetos de forma incorreta.
- Não há avaliação com usuários nem auditoria de vieses.
- O dataset deve cobrir ambientes, ângulos, distâncias e iluminações variados, e registrar a origem e a licença das imagens. Evite rostos nítidos de terceiros.
- Qualquer adoção deve deixar claro que a ferramenta é **complementar**.

## Próximos passos

- Concluir a coleta e a anotação do dataset e executar o ajuste fino do YOLOv8n.
- Registrar as métricas reais e rodar os testes de robustez e regressão.
- Validar a integração completa entre interface, n8n e API.
- Realizar testes de usabilidade com participação voluntária e consentida de pessoas com deficiência visual.
- Avaliar monitoramento de qualidade e de *data drift* após o uso real.

## Equipe

- Iraquitan Ítalo
- Marcelle Lima
- Henrique Barbosa
- Deise Candita
- Eduardo Andrade