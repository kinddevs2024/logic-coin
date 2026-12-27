const fs=require("node:fs");
process.chdir(__dirname);
const lines=["export const clips: Partial<Record<string, number>> = {"];
for(const lang of ["uz","ru","en"]) for(const n of [1,2,3,4,5,6]) {
  const key=lang+"-"+n;
  if(fs.existsSync("assets/tour/"+key+".mp3")) lines.push('  "'+key+'": require("../../assets/tour/'+key+'.mp3"),');
}
fs.writeFileSync("src/components/tour-clips.ts",lines.join("\n")+"\n};\n");
console.log(lines.length-1,"/ 18");
