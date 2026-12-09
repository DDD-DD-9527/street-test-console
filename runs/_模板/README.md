# 如何新增一次运行记录

1. 在 `runs/` 下新建一个目录，目录名即运行ID（建议 `时间-套件`，如 `20261208-1142-street-verify`，不要以 `_` 开头）。
2. 放入两份文件：
   - `meta.json`：照抄本目录的 `meta.json` 改字段（suite/env/startTime/duration/steps/passed/failed/blocked/verdict/notes）。
   - `index.html`：Airtest 式报告（可单文件内嵌截图，或在本目录放图片用相对路径引用）。
3. 刷新报告台首页即可看到；也可访问 `/api/runs` 校验。
4. 生成脚本无需改动：脚本把产物写到该目录即可。
