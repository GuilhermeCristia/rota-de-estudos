/** Textos curtos em português usados como material de estudo nos testes. */

export const TEXTO_REDES = `1. Modelo OSI

O modelo OSI é um modelo de referência que organiza a comunicação em redes em sete camadas. Cada camada do modelo OSI oferece serviços para a camada imediatamente superior. A camada física transmite os bits pelo meio de transmissão, como cabos de cobre ou fibra óptica. A camada de enlace organiza os bits em quadros e detecta erros de transmissão. A camada de rede escolhe a rota dos pacotes entre redes diferentes. A camada de transporte garante a entrega confiável dos dados entre processos.

2. Protocolo TCP

O protocolo TCP é um protocolo orientado à conexão que garante a entrega ordenada dos dados. O protocolo TCP estabelece a conexão em três etapas, o chamado three-way handshake. O controle de fluxo do protocolo TCP evita que o remetente sobrecarregue o destinatário. Em redes congestionadas, o protocolo TCP reduz a taxa de envio para evitar perdas de pacotes. A porta 80 é usada pelo protocolo HTTP, que funciona sobre o protocolo TCP.

3. Protocolo UDP

O protocolo UDP é um protocolo sem conexão que não garante a entrega dos pacotes. O protocolo UDP tem cabeçalho de apenas 8 bytes, menor que o cabeçalho do protocolo TCP. Aplicações de vídeo em tempo real preferem o protocolo UDP porque toleram perdas de pacotes. O protocolo DNS usa o protocolo UDP na porta 53 para consultas rápidas. Não confunda: o protocolo UDP não faz controle de fluxo nem retransmissão de pacotes.

4. Endereçamento IP

O endereço IP é um número que identifica um dispositivo em uma rede de computadores. O endereço IPv4 possui 32 bits, enquanto o endereço IPv6 possui 128 bits. A máscara de rede separa a parte da rede e a parte do dispositivo no endereço IP. O roteador encaminha os pacotes entre redes diferentes usando a tabela de rotas. São tipos de endereço IP: público, privado, de loopback e de broadcast.

5. Segurança em redes

O firewall é um sistema que filtra o tráfego da rede de acordo com regras definidas. A criptografia protege a confidencialidade dos dados transmitidos pela rede. Uma VPN cria um túnel criptografado entre dois pontos através da internet. Atenção: o firewall não impede ataques que chegam por conexões já autorizadas. A autenticação de dois fatores reduz o risco de invasão de contas na rede.
`;

export const TEXTO_LICITACOES = `CAPÍTULO I – PRINCÍPIOS

O princípio da legalidade é a regra que obriga a administração pública a agir somente conforme a lei. O princípio da publicidade é a exigência de divulgar os atos da administração pública aos cidadãos. O princípio da impessoalidade é o dever de tratar todos os licitantes sem favorecimento pessoal. O princípio da eficiência é a busca do melhor resultado com o menor custo para a administração pública. A moralidade administrativa exige que o gestor público atue com honestidade e boa-fé.

CAPÍTULO II – MODALIDADES

O pregão é a modalidade de licitação usada para a aquisição de bens e serviços comuns. A concorrência é a modalidade de licitação usada para contratações de grande valor e obras complexas. O concurso é a modalidade de licitação usada para a escolha de trabalho técnico, científico ou artístico. O leilão é a modalidade de licitação usada para a alienação de bens da administração pública. O diálogo competitivo é a modalidade de licitação criada em 2021 para contratações inovadoras.

CAPÍTULO III – PRAZOS

O prazo para apresentação de propostas no pregão de bens comuns é de 8 dias úteis. O prazo para interposição de recurso administrativo é de 3 dias úteis após a intimação. A garantia contratual pode chegar a 5 por cento do valor inicial do contrato. Em obras de grande vulto, a garantia contratual pode chegar a 10 por cento do valor do contrato. O contrato de serviços contínuos pode durar até 5 anos, prorrogáveis até 10 anos. A nova lei de licitações foi publicada em 2021 e substituiu a lei de 1993.

CAPÍTULO IV – FASES

As fases da licitação são: preparatória, divulgação do edital, apresentação de propostas, julgamento, habilitação, recursos e homologação. Na fase preparatória, a administração pública elabora o estudo técnico preliminar e o termo de referência. A habilitação verifica se o licitante tem capacidade jurídica, técnica e econômica para cumprir o contrato. Atenção: a inversão de fases permite julgar as propostas antes da habilitação dos licitantes. A homologação é o ato que confirma o resultado da licitação e encerra o procedimento.
`;
