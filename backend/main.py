import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv("OPENAI_API_KEY")
if not api_key:
    raise Exception("未找到密钥，请在 .env 文件中设置 OPENAI_API_KEY")

client = OpenAI(api_key=api_key)
# 会话历史（短期记忆），预置系统提示强化记忆能力
conversation_history = [
    {"role": "system", "content": "你是一个对话助手，你必须严格记住用户告诉你的信息，包括名字、偏好、上下文。除非用户明确要求，否则不要遗忘任何信息。"}
]

app = FastAPI()

# 允许跨域（关键）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class AskRequest(BaseModel):
    prompt: str

# 支持 POST + OPTIONS
@app.api_route("/ask", methods=["POST", "OPTIONS"])
async def ask_ai(req: AskRequest = None):
    # 处理 OPTIONS 预检
    if req is None:
        return {"reply": "OK"}

    try:
        # 确保系统提示始终存在在第一位
        if not conversation_history or conversation_history[0].get("role") != "system":
            conversation_history.insert(0, {"role": "system", "content": "你是一个对话助手，你必须严格记住用户告诉你的信息，包括名字、偏好、上下文。除非用户明确要求，否则不要遗忘任何信息。"})
        # 将用户输入加入历史
        conversation_history.append({"role": "user", "content": req.prompt})

        # 调用 GPT，携带完整对话历史
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=conversation_history
        )

        raw = response.choices[0].message.content

        # 将 AI 回复加入历史
        conversation_history.append({"role": "assistant", "content": raw})

        return {"reply": raw}

    except Exception as e:
        return {"reply": f"AI 调用失败: {str(e)}"}