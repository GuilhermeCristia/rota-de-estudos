# Rota de Estudos

O vocabulário do app: um plano de estudos para universitários e concurseiros, que transforma o material de estudo em mapas mentais, questionários, resumos e flashcards.

## Estudante e plano

**Perfil**:
Os dados do estudante que guiam o plano: o modo, os dias disponíveis e a meta semanal de horas.

**Modo**:
O tipo de estudante: _concurseiro_ (estuda para um concurso, com uma prova e um edital) ou _universitário_ (estuda as disciplinas do semestre, cada uma com as suas provas).

**Matéria**:
Uma área de estudo do estudante, com peso (prioridade) e, para universitários, as suas provas. Na interface, os universitários veem "disciplina" e os concurseiros veem "matéria do edital".
_Avoid_: disciplina (fora dos textos da interface)

**Prova**:
Uma avaliação com nome e data. Para concurseiros é a prova do concurso; para universitários, cada matéria tem as suas.

**Cronograma**:
A distribuição das matérias pelos dias da semana, montada a partir do perfil. Matérias com prova próxima ganham mais tempo.
_Avoid_: agenda

**Sessão**:
Um período de estudo registrado pelo estudante (matéria, duração e data).
_Avoid_: sessão para falar da conta (use **Login**)

**Índice de evolução**:
A nota de 0 a 100 que resume a constância, a meta semanal de horas e os acertos nos questionários e nos jogos.

## Conta

**Login**:
A conta conectada do estudante, que guarda os dados na nuvem.
_Avoid_: sessão

**Modo local**:
O uso sem login: os dados ficam só no navegador do estudante, e todo material é gerado sem IA.

**Cota**:
O limite de usos da IA por estudante (e no total) a cada hora.

## Material

**Material de estudo**:
O texto de onde se gera o material: um PDF ou um texto colado.
_Avoid_: fonte, arquivo

**Anexo**:
Um PDF de apoio guardado numa matéria.

**Anotação**:
Uma nota do estudante sobre uma matéria, opcionalmente ligada a um anexo.

**Material gerado**:
O que se produz a partir do material de estudo: um mapa mental, um questionário ou um resumo.

**Alvo**:
O tipo de material que se pede para gerar: mapa mental, questões, resumo ou cartões. Na página Gerar só aparecem os três primeiros; os cartões são pedidos na área de jogos.

**Origem**:
Quem produziu um material gerado: o gerador local, a IA ou o próprio estudante (manual).
_Avoid_: fonte

**Mapa mental**:
Uma árvore de ideias curtas a partir de um tema central, com conexões entre ramos diferentes.

**Síntese do mapa**:
As 2 ou 3 frases que acompanham um mapa mental e dizem do que ele trata.
_Avoid_: resumo do mapa

**Resumo**:
Um material gerado com visão geral, seções, conceitos, pontos de atenção e perguntas de revisão.

**Questionário**:
Um conjunto de questões de múltipla escolha sobre um material.

**Questão**:
Um enunciado com alternativas, a correta e, opcionalmente, uma explicação, um tipo e um nível.

**Tentativa**:
Uma resolução de questionário, com acertos e total.

## Revisão e jogos

**Cartão**:
Um flashcard: uma pergunta (frente) e a resposta (verso), revisado com repetição espaçada.
_Avoid_: card

**Material de origem**:
O mapa, questionário ou resumo de onde um cartão saiu.

**Caixa**:
O nível de domínio de um cartão (0 = novo ou errado, 5 = dominado), que define quando ele volta para revisão.

**Partida**:
Uma rodada de um minijogo, com pontuação, acertos e duração.
