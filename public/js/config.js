// =====================================================================
//  CONFIGURAÇÃO DO SITE
// =====================================================================
//  Coordenadas em pixels da imagem de 3840x2160: [x, y, largura, altura].
//  As imagens em public/imgs/ foram geradas a partir de imgs/Oficiais/
//  (recortadas, limpas e convertidas para WebP) — veja ferramentas/processar.py.
// =====================================================================

window.MILAGRES = {
  largura: 3840,
  altura: 2160,

  fundo: "imgs/fundo.webp",
  fundoMini: "imgs/fundo-mini.webp",

  // Ordem da lista = ordem em que aparecem na página de resultados.
  pessoas: [
    {
      id: "lankaster", nome: "Lankaster",
      imagem: "imgs/lankaster.webp", caixa: [296, 824, 772, 1316],
      presente: { imagem: "imgs/presente-lankaster.webp", caixa: [564, 1792, 392, 276], mini: "imgs/mini-lankaster.webp" },
    },
    {
      id: "balu", nome: "Balu",
      imagem: "imgs/balu.webp", caixa: [784, 764, 352, 552],
      presente: { imagem: "imgs/presente-balu.webp", caixa: [928, 1084, 704, 524], mini: "imgs/mini-balu.webp" },
    },
    {
      id: "hunter", nome: "Hunter",
      imagem: "imgs/hunter.webp", caixa: [1424, 220, 400, 852],
      presente: { imagem: "imgs/presente-hunter.webp", caixa: [812, 744, 476, 708], mini: null /* null = mostra o emoji 🎁 */ },
    },
    {
      id: "euli", nome: "Euli",
      imagem: "imgs/euli.webp", caixa: [2100, 976, 416, 576],
      presente: { imagem: "imgs/presente-euli.webp", caixa: [1936, 1288, 116, 156], mini: "imgs/mini-euli.webp" },
    },
    {
      id: "fireen", nome: "Fireen",
      imagem: "imgs/fireen.webp", caixa: [2228, 1252, 356, 520],
      presente: { imagem: "imgs/presente-fireen.webp", caixa: [2228, 1512, 88, 100], mini: "imgs/mini-fireen.webp" },
    },
    {
      id: "red", nome: "Red",
      imagem: "imgs/red.webp", caixa: [3212, 952, 628, 868],
      presente: { imagem: "imgs/presente-red.webp", caixa: [2588, 1508, 524, 384], mini: "imgs/mini-red.webp" },
    },
  ],

  // Empilhamento das pessoas (a última fica na frente): o Lankaster fica
  // na frente do Balu e o Fireen na frente do Euli.
  ordemPessoas: ["balu", "lankaster", "hunter", "euli", "fireen", "red"],

  // Empilhamento dos presentes (o primeiro fica mais atrás).
  // A caixa azul do Hunter fica atrás da caixa de patinhos do Balu.
  ordemPresentes: ["hunter", "balu", "lankaster", "euli", "fireen", "red"],

  // Áudio: deixe null para usar os sons gerados pelo próprio navegador
  // (música natalina em caixinha de música, lareira e vento).
  // Para usar um arquivo seu, coloque em public/audio/ e escreva o caminho,
  // ex.: musica: "audio/musica.mp3"
  audio: {
    musica: null,
    lareira: null,
    vento: null,
    volume: 0.8,
  },
};
