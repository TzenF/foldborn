# One development image for the server and the interface. The source is mounted in /foldborn/app by docker-compose.yml.
# The packages are installed one level above: Node finds them there, and the mounted source cannot hide them.
FROM node:24-slim
WORKDIR /foldborn
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci
ENV PATH=/foldborn/node_modules/.bin:$PATH
WORKDIR /foldborn/app
