"""Cookie de sessão (ADR 0001, seção 9): o navegador guarda o token e nenhum script consegue lê-lo.

`SameSite=Strict` impede que outro site envie o cookie. O front chama a API pelo próprio domínio
(rewrite da Vercel, proxy do Vite e do nginx), então o cookie é sempre de primeira parte.
"""

from fastapi import Response

SESSION_COOKIE = "eduspace_sessao"

# Defesa extra contra CSRF: um formulário de outro site não consegue enviar cabeçalho próprio, e
# um `fetch` de outra origem com ele exige preflight, que o CORS recusa.
CSRF_HEADER = "X-Requested-With"


def set_session_cookie(response: Response, token: str, max_age: int) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=max_age,
        path="/",
        secure=True,
        httponly=True,
        samesite="strict",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(SESSION_COOKIE, path="/", secure=True, httponly=True, samesite="strict")
