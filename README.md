# TOOLS

目前收录一个可以在本地运行的[旅行规划工具](Life/travel-planner/)。在同一份计划里安排行程、标记地图地点、计算人均预算，并给同行人分配准备事项。

## 启动

在仓库根目录运行以下命令，只需 Python 3 标准库。

```sh
python3 Life/travel-planner/server.py
```

打开 [127.0.0.1:8788](http://127.0.0.1:8788/)，点击「+」新建旅行。也可以直接用浏览器打开 [index.html](Life/travel-planner/index.html)，这时记录保存在当前浏览器里。

## 和同行人共享

「导出全部旅行」会把所有旅行写入同一个 JSON 文件。分享前检查同行人、行程和备注。导入时会询问是否覆盖已有旅行，建议先导出备份。

[使用说明](Life/travel-planner/README.md) · [前端测试](tests/travel.cjs) · [本地服务测试](tests/travel_service.py)
