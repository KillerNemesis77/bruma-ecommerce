FROM node:24-alpine AS build
WORKDIR /build
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY . .
RUN npm run lint && npm test && npm run build

FROM nginx:1.31-alpine
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=build /build/dist/ /usr/share/nginx/html/
USER nginx
EXPOSE 8080
ENTRYPOINT ["nginx", "-g", "daemon off;"]
