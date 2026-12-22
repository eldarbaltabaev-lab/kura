/* Настройки проекта Firebase.
   Где взять: console.firebase.google.com → ваш проект → ⚙ Project settings → General →
   Your apps → Web app (значок </>) → SDK setup and configuration → Config.
   Скопируйте значения сюда. Это не пароль: доступ к данным защищают правила Firestore (firestore.rules).
   Пока apiKey пустой, Кура работает без облака — данные только в этом браузере. */
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};
