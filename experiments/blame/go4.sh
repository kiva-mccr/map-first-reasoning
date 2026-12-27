for i in 1 2 3 4; do PART=$i node real3.mjs "calm,calm+reach" $i 5 > log4-$i.txt 2>&1 & done; wait
