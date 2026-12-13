"""Metricas por PRESENCA de classe na imagem (multirrotulo).
Usadas para comparar modelos que nao dao caixas (ex.: Gemini) com o YOLO.
NAO e mAP: so avalia 'a classe X esta na imagem?', nao onde."""


def avaliar_presenca(verdade, previsto, classes):
    """verdade, previsto: listas de conjuntos de classes, uma por imagem."""
    por_classe = {}
    for c in classes:
        tp = sum(1 for v, p in zip(verdade, previsto) if c in v and c in p)
        fp = sum(1 for v, p in zip(verdade, previsto) if c not in v and c in p)
        fn = sum(1 for v, p in zip(verdade, previsto) if c in v and c not in p)
        prec = tp / (tp + fp) if tp + fp else 0.0
        rec = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0.0
        por_classe[c] = {"precisao": round(prec, 3), "recall": round(rec, 3),
                         "f1": round(f1, 3), "suporte": tp + fn}
    com_suporte = [v for v in por_classe.values() if v["suporte"] > 0]
    n = len(com_suporte) or 1
    macro = {k: round(sum(v[k] for v in com_suporte) / n, 3) for k in ("precisao", "recall", "f1")}
    return {"por_classe": por_classe, "macro": macro}
