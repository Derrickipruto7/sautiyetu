/* Everyday phrases to translate and say aloud. Short, natural, culturally neutral.
   Add more freely: each needs a stable id (never reuse or renumber an id once released). */
window.PROMPTS = (function () {
  const sets = {
    greetings: ["Hello, how are you?", "I am fine, thank you.", "Good morning.", "Good evening.", "Goodbye, see you tomorrow.", "Welcome to my home.", "What is your name?", "My name is Amina.", "Nice to meet you.", "Thank you very much.", "You are welcome.", "Please help me.", "I am sorry.", "Excuse me.", "Happy birthday."],
    numbers: ["One, two, three, four, five.", "Six, seven, eight, nine, ten.", "Twenty.", "One hundred.", "One thousand shillings.", "I have three goats and five chickens.", "Half a kilogram.", "The first, the second, the third."],
    time: ["Today is Monday.", "Tomorrow I will go to the market.", "Yesterday it rained.", "It is seven o'clock.", "Come back in the evening.", "Every morning I wake up early.", "What time does the bus leave?", "Next week is a holiday."],
    family: ["This is my mother.", "My father is a farmer.", "I have two brothers and one sister.", "The children are playing outside.", "My grandmother lives in the village.", "Our baby is sleeping.", "My neighbour is a teacher.", "We are a big family."],
    market: ["How much is this?", "That is too expensive.", "I want two kilograms of maize flour.", "Can you reduce the price?", "I would like a cup of tea with milk.", "The food is delicious.", "I am hungry.", "I am thirsty, please give me water.", "Where can I buy vegetables?", "Fresh tomatoes and onions.", "Do you have change?"],
    travel: ["Where is the bus stage?", "Turn left at the junction.", "Go straight and then turn right.", "How far is it from here?", "Stop here, please.", "I am going to Nairobi.", "The road is closed.", "Please wait for me here.", "Which way to the river?"],
    health: ["I have a headache.", "Where is the nearest hospital?", "I need a doctor.", "Take this medicine twice a day.", "Wash your hands with soap.", "The baby has a fever.", "Drink clean water.", "I feel better today.", "Sleep well and rest."],
    farm: ["The rain has started.", "We planted maize and beans.", "The cows are in the field.", "The river is full.", "The sun is hot today.", "Plant trees to protect the land.", "The harvest was good this year.", "Bring the animals home before dark.", "The soil is dry."],
    school: ["The teacher is in the classroom.", "I am learning to read.", "Open your books.", "I work at a small shop.", "The meeting starts at nine.", "Write your name here.", "Listen carefully and then answer.", "Practice makes you better."],
    feelings: ["I am happy to see you.", "I am tired.", "Do not worry, everything will be fine.", "I love my country.", "Be kind to others.", "I am proud of you.", "That is very funny.", "I do not understand, please say it again."],
    home: ["Close the door, please.", "The house is clean.", "Light the fire.", "Bring the chair.", "Where are the keys?", "Switch off the light.", "Dinner is ready.", "The water is boiling."],
    phone: ["Send me money by M-Pesa.", "My phone has no airtime.", "Please call me later.", "I will pay tomorrow.", "The network is bad.", "I will send you a message.", "Charge your phone."],
    community: ["Let us work together as neighbours.", "Peace is more important than anything.", "Everyone has the right to be heard.", "Help your neighbour when they are in need.", "The elders will speak first.", "We are meeting under the tree."],
  };
  const out = [];
  Object.keys(sets).forEach((cat) => sets[cat].forEach((text, i) => out.push({ id: cat.slice(0, 3) + String(i + 1).padStart(2, "0"), cat, text })));
  return out;
})();
