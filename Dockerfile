FROM nginx:latest

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html styles.css nemo-morph.js nemo-pet-video.js nemo-gesture.js app.js /usr/share/nginx/html/
COPY assets/site/ /usr/share/nginx/html/assets/site/

EXPOSE 80
