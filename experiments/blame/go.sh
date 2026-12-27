for i in 1 2 3 4; do PART=$i node real.mjs "as is,all,alarm,comfort,quarter,local" $i 5 > log-$i.txt 2>&1 & done; wait; echo finished
