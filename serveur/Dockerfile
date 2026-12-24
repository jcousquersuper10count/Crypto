FROM node:22-alpine
WORKDIR /vault
COPY index.html *.js *.css ./
COPY data ./data
COPY vendor ./vendor
COPY serveur ./serveur
RUN mkdir /donnees && chown node:node /donnees
ENV DONNEES=/donnees SITE=/vault
VOLUME /donnees
USER node
EXPOSE 8080
HEALTHCHECK --interval=1m --timeout=5s CMD wget -qO- http://127.0.0.1:8080/sante || exit 1
CMD ["node", "serveur/serveur.js"]
