TikZ sources for the figures in the posts. `./build.sh` (or `./build.sh name`) compiles each `.tex`
with pdflatex and writes `../images/<name>.svg`. Needs TeX Live (pgfplots) and poppler's `pdftocairo`.
Shared colours and axis style live in `preamble.tex`. The interactive distribution plots are not here;
they are drawn in the browser by `public/js/distplot.js`.
