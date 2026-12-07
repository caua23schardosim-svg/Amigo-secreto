# Amigo Secreto

Site de amigo secreto com criação de salas, entrada por código e sorteio privado.

## Como executar no computador

1. Instale o Node.js (versão 18 ou superior): https://nodejs.org/
2. Extraia esta pasta.
3. Abra o terminal dentro da pasta do projeto.
4. Execute:

   ```bash
   npm install
   npm start
   ```

5. Abra http://localhost:3000 no navegador.

Para amigos em outros celulares acessarem, o servidor precisa ser publicado na internet. O projeto pode ser hospedado em serviços que aceitam Node.js (por exemplo, Render ou Railway). Configure um disco persistente para manter o arquivo `rooms.json` entre reinicializações/deploys.

## O que já funciona

- Criar sala e gerar código de 5 caracteres.
- Entrar em sala usando código.
- Lista de participantes atualizada em tempo real.
- Identificação do administrador.
- Sorteio sem a pessoa tirar a si mesma.
- Resultado enviado individualmente para cada participante.
- Recuperação da participação no mesmo navegador após atualizar a página.
- Salas e sorteios salvos em `rooms.json`.

## Observações

- É necessário pelo menos 2 participantes.
- Limite de 50 participantes por sala.
- O sorteio não pode ser desfeito pela interface depois de iniciado.
- Não compartilhe o arquivo `rooms.json`: ele contém os dados e os resultados privados das salas.
- Para uso público maior, recomenda-se adicionar autenticação, proteção contra abuso e armazenamento de dados mais robusto.
