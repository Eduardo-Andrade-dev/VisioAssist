# Dataset

Formato YOLO. Nomes de arquivo: `<cena>_<numero>.jpg` (ex.: `corredor01_003.jpg`).
Cada foto tem um `.txt` com o mesmo nome em `labels/`: `classe x_centro y_centro largura altura` (valores 0 a 1).

    dataset/
      images/   corredor01_001.jpg ...
      labels/   corredor01_001.txt ...
      classes.txt   (uma classe por linha, em portugues; a ordem define o ID)

`classes.txt` e um exemplo: ajustem para as classes do grupo.
Depois rode:  python ml/dividir_dataset.py --origem dataset --destino dataset_split --classes dataset/classes.txt
