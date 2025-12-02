import os
from dotenv import load_dotenv
from fastapi import FastAPI, Request, Response
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware
import requests
import json
import logging

# 设置日志级别
logging.basicConfig(level=logging.INFO)

# 1. 初始化APP
app = FastAPI(title="豆包API接口", version="1.0")

# 2. 【关键修改】跨域配置 (CORS)
# 为了方便调试，这里暂时允许所有来源 ("*") 访问
# 如果以后正式上线，建议把 "*" 改回具体的前端域名
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],    # 允许所有IP访问
    allow_credentials=True,
    allow_methods=["*"],    # 允许所有请求方法 (POST, GET 等)
    allow_headers=["*"],    # 允许所有请求头
)

# 3. 基础路由
@app.get("/", summary="欢迎页面")
async def root():
    return {"message": "欢迎使用豆包API接口 - 阿里云部署版"}

@app.get("/favicon.ico", include_in_schema=False)
async def favicon():
    return Response(content=b"", media_type="image/x-icon")

# 4. 加载环境变量与配置
load_dotenv()  # 必须确保 .env 文件在同级目录下
api_key = os.getenv("DOUBAO_API_KEY")

# 检查 Key 是否存在
if not api_key:
    # 这里的报错会在启动时直接提示，方便排查
    logging.error("未找到 DOUBAO_API_KEY，请检查 .env 文件！")
    # 为了防止启动报错退出，这里可以选择抛出异常或者仅打印日志，这里选择抛出以引起注意
    # raise ValueError("请在.env文件中配置DOUBAO_API_KEY环境变量") 

# 火山方舟配置
BASE_URL = "https://ark.cn-beijing.volces.com/api/v3/chat/completions"
MODEL_NAME = "doubao-seed-1-6-251015"

# 5. 核心逻辑函数
def send_message(prompt: str) -> dict:
    """发送请求到豆包API并返回结果"""
    # 再次检查 Key，防止运行时出错
    if not api_key:
        return {"reply": "服务器端未配置 API Key"}

    payload = {
        "model": MODEL_NAME,
        "max_completion_tokens": 65535,
        "messages": [{"role": "user", "content": prompt}],
        "reasoning_effort": "medium"
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }

    try:
        logging.info(f"正在发送请求给豆包... Prompt: {prompt[:20]}...")
        response = requests.post(
            url=BASE_URL,
            headers=headers,
            json=payload,
            timeout=30
        )
        response.raise_for_status()
        data = response.json()

        if not isinstance(data, dict):
            return {"reply": f"返回数据格式错误：{data}"}
        if "choices" not in data or len(data["choices"]) == 0:
            return {"reply": f"无有效回复数据：{data}"}
        
        first_choice = data["choices"][0]
        if "message" not in first_choice or "content" not in first_choice["message"]:
            return {"reply": f"回复内容缺失：{first_choice}"}
        
        reply_content = first_choice["message"]["content"]
        logging.info("成功获取回复")
        return {"reply": reply_content}

    except requests.exceptions.Timeout:
        logging.error("请求豆包超时")
        return {"reply": "请求超时，请稍后重试"}
    except requests.exceptions.RequestException as e:
        logging.error(f"请求失败：{str(e)}")
        return {"reply": f"请求失败：{str(e)}"}
    except Exception as e:
        logging.error(f"系统异常：{str(e)}")
        return {"reply": f"系统异常：{str(e)}"}

# 6. 定义请求体模型
class AskRequest(BaseModel):
    prompt: str = Field(
        ...,
        description="用户输入的提问内容",
        example="请用一句话介绍一下豆包是什么。"
    )

# 7. 定义API接口
@app.post("/ask", summary="豆包对话接口", response_model=dict)
async def ask_question(req: AskRequest):
    prompt = req.prompt.strip()
    if not prompt:
        return {"reply": "请输入有效的提问内容"}
    return send_message(prompt)

# 8. 本地调试入口
if __name__ == "__main__":
    # 只有直接运行 python main.py 时才会执行这里
    print("开始本地测试...")
    test_prompt = "你好，豆包！"
    result = send_message(test_prompt)
    print("豆包回复：", result["reply"])