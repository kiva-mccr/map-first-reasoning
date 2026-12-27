for i in 1 2; do PART=$i node real2.mjs "all,all+far,patience" $i 5 > log3-$i.txt 2>&1 & done
for i in 3 4; do PART=$i node real2.mjs "all+far,patience" $i 5 > log3-$i.txt 2>&1 & done; wait
