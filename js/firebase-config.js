/* Настройки проекта Firebase.
   Где взять: console.firebase.google.com → ваш проект → ⚙ Project settings → General →
   Your apps → Web app (значок </>) → SDK setup and configuration → Config.
   Скопируйте значения сюда. Это не пароль: доступ к данным защищают правила Firestore (firestore.rules).
   Если apiKey оставить пустым, Store работает без облака — данные только в этом браузере. */
export const firebaseConfig = {
  apiKey: "AIzaSyBbv47AC0rshJA0hDIU6CJFrVmSMw8-xqU",
  authDomain: "ovrsz-store.firebaseapp.com",
  projectId: "ovrsz-store",
  storageBucket: "ovrsz-store.firebasestorage.app",
  messagingSenderId: "192628104175",
  appId: "1:192628104175:web:1276cbb0d0dcb8750db41a"
};
