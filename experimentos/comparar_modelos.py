"""Experimento comparativo no MESMO conjunto de teste:
  (1) YOLOv8n pre-treinado (COCO)   (2) YOLO ajustado pelo grupo   (3) Gemini (zero-shot)

Metrica: presenca de cada classe por imagem (precisao/recall/F1) + latencia media.
O Gemini nao devolve caixas, entao a comparacao justa e por presenca, nao mAP.

Uso:
    pip install ultralytics google-genai matplotlib
    export GEMINI_API_KEY=...        (opcional; sem ela o Gemini e ignorado)
    python comparar_modelos.py --teste ../dataset_split/test --classes ../dataset/classes.txt \
        --pesos ../models/best.pt --saida resultados_comparacao

ATENCAO (LGPD): as imagens de teste sao enviadas ao Google. Use so fotos do grupo, sem rostos.
Os nomes das classes do dataset devem estar em portugues (pessoa, cadeira, ...).
"""
import argparse
import json
import os
import sys
import time
from pathlib import Path

from metricas_presenca import avaliar_presenca

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from descricao import traduzir_classe  # noqa: E402

EXT = {".jpg", ".jpeg", ".png"}
ALIASES = {"mesa de jantar": "mesa", "planta em vaso": "planta", "televisão": "tv"}


def ler_verdade(pasta_teste, classes):
    pasta = Path(pasta_teste)
    imagens = sorted(p for p in (pasta / "images").iterdir() if p.suffix.lower() in EXT)
    verdade = []
    for img in imagens:
        lab = pasta / "labels" / (img.stem + ".txt")
        ids = set()
        if lab.exists():
            ids = {int(l.split()[0]) for l in lab.read_text().splitlines() if l.strip()}
        verdade.append({classes[i] for i in ids})
    return imagens, verdade


def interpretar_resposta(texto, classes):
    """Extrai as classes validas da resposta JSON do Gemini. Falha -> conjunto vazio."""
    try:
        dados = json.loads(texto)
        itens = dados.get("classes", []) if isinstance(dados, dict) else dados
        return {c for c in itens if c in classes}, True
    except (ValueError, TypeError, AttributeError):
        return set(), False


def prever_yolo(pesos, imagens, classes, traduzir, conf=0.4):
    from ultralytics import YOLO
    modelo = YOLO(str(pesos))
    previsto, tempos = [], []
    for img in imagens:
        t = time.time()
        r = modelo.predict(str(img), conf=conf, verbose=False)[0]
        tempos.append((time.time() - t) * 1000)
        nomes = set()
        for caixa in r.boxes:
            nome = modelo.names[int(caixa.cls)]
            if traduzir:
                nome = traduzir_classe(nome)
            nome = ALIASES.get(nome, nome)
            if nome in classes:
                nomes.add(nome)
        previsto.append(nomes)
    return previsto, sum(tempos) / len(tempos)


def prever_gemini(imagens, classes, pausa):
    from google import genai
    from google.genai import types
    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    modelo = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")
    prompt = (f"Quais destas classes aparecem na imagem: {', '.join(classes)}? "
              'Responda somente JSON no formato {"classes": ["..."]}, usando apenas nomes da lista.')
    previsto, tempos, falhas = [], [], 0
    for img in imagens:
        mime = "image/png" if img.suffix.lower() == ".png" else "image/jpeg"
        t = time.time()
        resp = client.models.generate_content(
            model=modelo,
            contents=[types.Part.from_bytes(data=img.read_bytes(), mime_type=mime), prompt],
            config=types.GenerateContentConfig(response_mime_type="application/json"))
        tempos.append((time.time() - t) * 1000)
        nomes, ok = interpretar_resposta(resp.text, classes)
        falhas += 0 if ok else 1
        previsto.append(nomes)
        time.sleep(pausa)
    return previsto, sum(tempos) / len(tempos), falhas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--teste", required=True)
    ap.add_argument("--classes", required=True)
    ap.add_argument("--pesos", required=True, help="pesos do YOLO ajustado (best.pt)")
    ap.add_argument("--saida", default="resultados_comparacao")
    ap.add_argument("--pausa", type=float, default=1.0, help="segundos entre chamadas ao Gemini")
    a = ap.parse_args()

    classes = [c.strip() for c in Path(a.classes).read_text(encoding="utf-8").splitlines() if c.strip()]
    imagens, verdade = ler_verdade(a.teste, classes)
    print(f"{len(imagens)} imagens de teste")

    resultados = {}
    prev, lat = prever_yolo("yolov8n.pt", imagens, classes, traduzir=True)
    resultados["YOLOv8n pre-treinado (COCO)"] = {**avaliar_presenca(verdade, prev, classes), "latencia_ms": round(lat, 1)}
    prev, lat = prever_yolo(a.pesos, imagens, classes, traduzir=False)
    resultados["YOLO ajustado (grupo)"] = {**avaliar_presenca(verdade, prev, classes), "latencia_ms": round(lat, 1)}
    if os.getenv("GEMINI_API_KEY"):
        prev, lat, falhas = prever_gemini(imagens, classes, a.pausa)
        resultados["Gemini (zero-shot)"] = {**avaliar_presenca(verdade, prev, classes),
                                            "latencia_ms": round(lat, 1), "respostas_invalidas": falhas}
    else:
        print("GEMINI_API_KEY nao definida: Gemini ignorado.")

    saida = Path(a.saida)
    saida.mkdir(parents=True, exist_ok=True)
    (saida / "comparacao.json").write_text(json.dumps(resultados, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"\n{'Modelo':32s} {'Prec':>6s} {'Recall':>7s} {'F1':>6s} {'ms/img':>8s}")
    for nome, r in resultados.items():
        m = r["macro"]
        print(f"{nome:32s} {m['precisao']:6.3f} {m['recall']:7.3f} {m['f1']:6.3f} {r['latencia_ms']:8.1f}")

    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        nomes = list(resultados)
        largura = 0.25
        fig, ax = plt.subplots(figsize=(8, 4.5))
        for i, metrica in enumerate(["precisao", "recall", "f1"]):
            ax.bar([x + i * largura for x in range(len(nomes))],
                   [resultados[n]["macro"][metrica] for n in nomes], largura, label=metrica)
        ax.set_xticks([x + largura for x in range(len(nomes))])
        ax.set_xticklabels(nomes, rotation=12)
        ax.set_ylim(0, 1)
        ax.set_title("Comparacao por presenca de classe (macro)")
        ax.legend()
        plt.tight_layout()
        plt.savefig(saida / "comparacao.png", dpi=150)
    except ImportError:
        print("matplotlib ausente: grafico nao gerado.")


if __name__ == "__main__":
    main()
