#!/bin/sh
# Rebuild every figure: TikZ source -> PDF -> SVG in /images.  Usage: figures/build.sh [name ...]
set -e
cd "$(dirname "$0")"
names=${*:-$(ls *.tex | grep -v preamble | sed 's/\.tex$//')}
mkdir -p build
for n in $names; do
  pdflatex -interaction=nonstopmode -halt-on-error -output-directory=build "$n.tex" >/dev/null || { echo "FAILED: $n (see figures/build/$n.log)"; exit 1; }
  pdftocairo -svg "build/$n.pdf" "../images/$n.svg"
  echo "images/$n.svg"
done
