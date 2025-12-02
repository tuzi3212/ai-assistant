import os
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
import requests
import json
import logging
logging.basicConfig(level=logging.INFO)

# 【关键】确保app实例定义在模块最顶层，无任何缩进！
app = FastAPI(title="豆包API接口", version="1.0")

origins = [
    "http://127.0.0.1:5500",  # Allow frontend from this URL
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,  # Allow the specified frontend address
    allow_credentials=True,
    allow_methods=["*"],  # Allow all HTTP methods
    allow_headers=["*"],  # Allow all request headers
)

# 加载环境变量
load_dotenv()  # 加载.env文件中的DOUBAO_API_KEY

# 验证API密钥
api_key = os.getenv("DOUBAO_API_KEY")
if not api_key:
    raise ValueError("请在.env文件中配置DOUBAO_API_KEY环境变量")

# 火山方舟配置
BASE_URL = "https://ark.cn-beijing.volces.com/api/v3/chat/completions"
MODEL_NAME = "doubao-seed-1-6-251015"

def send_message(prompt: str) -> dict:
    """发送请求到豆包API并返回结果"""
    # 构建请求体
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
        # 发送POST请求（用json参数自动序列化，更安全）
        response = requests.post(
            url=BASE_URL,
            headers=headers,
            json=payload,  # 替代data=json.dumps(payload)
            timeout=30  # 增加超时保护
        )
        response.raise_for_status()  # 触发HTTP错误（如4xx/5xx）
        data = response.json()

        # 【修复核心】正确的返回结构检查
        if not isinstance(data, dict):
            return {"reply": f"返回数据格式错误：{data}"}
        if "choices" not in data or len(data["choices"]) == 0:
            return {"reply": f"无有效回复数据：{data}"}
        
        # 提取回复内容
        first_choice = data["choices"][0]
        if "message" not in first_choice or "content" not in first_choice["message"]:
            return {"reply": f"回复内容缺失：{first_choice}"}
        
        return {"reply": first_choice["message"]["content"]}

    except requests.exceptions.Timeout:
        return {"reply": "请求超时，请稍后重试"}
    except requests.exceptions.RequestException as e:
        logging.error(f"请求失败：{str(e)}")
        return {"reply": f"请求失败：{str(e)}"}
    except Exception as e:
        logging.error(f"系统异常：{str(e)}")
        return {"reply": f"系统异常：{str(e)}"}

# API接口：接收POST请求
@app.post("/ask", summary="豆包对话接口")
async def ask_question(request: Request):
    try:
        body = await request.json()
        prompt = body.get("prompt", "").strip()
        if not prompt:
            return {"reply": "请输入有效的提问内容"}
        return send_message(prompt)
    except json.JSONDecodeError:
        return {"reply": "请求体必须是有效的JSON格式"}
    except Exception as e:
        return {"reply": f"接口异常：{str(e)}"}

# 调试入口（仅手动运行文件时执行）
if __name__ == "__main__":
    # 测试发送消息
    test_prompt = "你好，豆包！"
    result = send_message(test_prompt)
    print("豆包回复：", result["reply"])
