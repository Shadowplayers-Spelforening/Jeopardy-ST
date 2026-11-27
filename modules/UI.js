import Category from "./Category.js";
import Constants from "./Constants.js";
import Game from "./Game.js";
import Question from "./Question.js";
import Team from "./Team.js";
import JSZip from '../lib/jszip.min.js';

export default class UI{

	game = null;		// Game
	wrap = document.getElementById('wrap');
	title = document.getElementById('title');
	gameState = document.getElementById('gameState');
	board = document.getElementById('board');
	teams = document.getElementById('teams');
	menu = document.getElementById('menu');
	boardName = document.getElementById('boardName');
	categories = document.getElementById('categories');
	question = document.getElementById('question');
	questionContent = document.getElementById('questionContent');
	questionText = document.getElementById('questionText');
	questionTeam = document.getElementById('questionTeam');
	questionTimer = document.getElementById('questionTimer');
	modal = document.getElementById('modal');
	modalContent = document.getElementById('modalContent');
	status = document.getElementById('status');
	controls = document.querySelector('#controls > ul');
	scoreboard = document.getElementById('scoreboard');

	questionSound = null;

	constructor(){

		this.menu.querySelectorAll('.button').forEach(b => b.addEventListener('click', (event) => {
			this.onMenuClick(event.currentTarget.dataset.id);
		}));
		this.modal.addEventListener('mousedown', () => this.modal.classList.toggle('hidden', true));
		this.modalContent.addEventListener('mousedown', (event) => event.stopPropagation());

		this.title.addEventListener('input', () => {
			this.game.name = this.title.innerText.trim();
			this.game.save();
		});

		this.question.addEventListener('click', () => {
			this.game.onQuestionOverlayBackgroundClicked();
		});

		this.questionContent.addEventListener('click', event => {
			event.stopImmediatePropagation();

		});

		window.addEventListener('keydown', (event) => {
			if( this.game.onKeyPress(event.key) ){
				event.preventDefault();
			}
		});

		this.toggleScoreBoard(false);

	}

	setGame( game ){
		this.game = game;
		//this.showCategoryBrowser();
	}

	onMenuClick( label ){

		this.menu.classList.toggle('off', true);
		setTimeout(() => this.menu.classList.toggle('off', false), 100);
		if( label === 'resetGame' )
			this.game.reset();
		else if( label === 'connectHub' )
			Game.Serial.connect();
		else if( label === 'enableEdit' )
			Game.toggleEditMode(true);
		else if( label === 'disableEdit' )
			Game.toggleEditMode(false);
		else if( label === 'categoryBrowser' )
			this.showCategoryBrowser();
		else if( label === 'gameBrowser' )
			this.showGameBrowser();
		else if( label === 'switchBoard' )
			this.game.advanceBoard();
		else if( label === 'editFinalQuestion' )
			this.showQuestionEditor( this.game, this.game.finalQuestion, this.game.finalQuestionCategory );

	}

	draw(){

		const isEditMode = Game.isEditMode();
		this.title.classList.toggle('hidden', !this.game);
		this.board.classList.toggle('hidden', !this.game);
		this.teams.classList.toggle('hidden', !this.game);
		this.wrap.classList.toggle('editMode', isEditMode);
		if( !this.game ){
			return;
		}

		this.renderTitle();
		this.renderTeams();
		this.renderBoard();
		this.renderStatus();

	}

	renderTitle(){

		this.title.innerText = this.game.name;
		const state = this.game.getState();
		if( !state )
			return;

		let stateName = state.execGetLabel();

		this.gameState.innerText = stateName;


	}

	renderTeams(){

		const game = this.game;
		let numConnected = 0;

		let pickingTeam = game.getCategoryPickingTeam();
		const state = game.getState();
		if( !state )
			return;

		if( state.id !== "board" )
			pickingTeam = null;

		const teams = this.teams.childNodes;
		for( let i = 0; i < this.game.teams.length; ++i ){

			const team = this.game.teams[i];
			numConnected += team.isConnected();

			if( !teams[i] ){

				const div = document.createElement('div')
				div.classList.add('team');
				div.classList.add(team.getColorLabel());
				this.teams.append(div);
				const teamName = document.createElement('div');
				teamName.contentEditable = true;
				teamName.spellcheck = false;
				teamName.classList.add('name');
				teamName.addEventListener('input', () => {
					team.name = teamName.innerText.trim();
					game.save();
				});
				div.append(teamName);
				const teamScore = document.createElement('div');
				teamScore.contentEditable = true;
				teamScore.spellcheck = false;
				teamScore.classList.add('score');
				div.append(teamScore);

			}

			const div = teams[i];

			const teamName = div.childNodes[0];
			teamName.innerText = team.getName();
			const teamScore = div.childNodes[1];
			teamScore.innerText = team.getScore();
			teamScore.addEventListener('input', () => {

				clearTimeout(teamScore._save);
				teamScore._save = setTimeout(() => {
					
					let score = parseInt(teamScore.innerText.trim());
					if( isNaN(score) )
						return;
					team.score = score;
					game.save();
					game.updateDisplay(team);

				}, 500);
				

			});
			div.classList.toggle('active', team === pickingTeam);

			div.classList.toggle('hidden', !team.isConnected());

		}

		// set grid-template-columns: repeat(5, 1fr);
		this.teams.style.gridTemplateColumns = `repeat(${numConnected}, 1fr)`;

	}

	renderCategory( colDiv, category ){

		const game = this.game;
		const questions = category.questions;
		const editMode = Game.isEditMode();
		
		colDiv.childNodes.forEach((q) => {
			q.classList.toggle('hidden', true);
			delete q.dataset.id;
		});
		let titleSpan;

		// Create title
		if( !colDiv.childNodes.length ){

			const div = document.createElement('div');
			div.classList.add('title');
			colDiv.append(div);

			const span = document.createElement('span');

			div.append(span);
			titleSpan = span;

		}
		else
			titleSpan = colDiv.childNodes[0].childNodes[0];


		titleSpan.oninput = () => {

			clearTimeout(span._save);
			span._save = setTimeout(() => {
				category.name = span.innerText.trim() || '???';
				Game.dbSaveCategory(category);

			}, 500);


		};


		const span = colDiv.childNodes[0].childNodes[0];
		span.innerText = this.game.presentedCategories.has(category.id) || editMode ? category.name : '???';
		span.contentEditable = editMode;
		span.spellcheck = false;



		colDiv.childNodes[0].classList.toggle('hidden', false);

		for( let i = 0; i < questions.length; ++i ){

			
			const question = questions[i];
			let div = colDiv.childNodes[i+1];
			if( !div ){

				div = document.createElement('div');
				div.classList.add('question');
				colDiv.append(div);

				const value = document.createElement('span');
				value.classList.add('value');
				div.append(value);

			}

			div.childNodes[0].innerText = question._value;

			div.classList.remove("valid");
			div.classList.remove("answered");

			if( editMode ){
				div.classList.toggle("valid", question.isValid());
			}
			else{
				const completed = game.isActiveQuestionCompleted(question);
				div.classList.toggle("answered", completed);
				if( completed && game.isQuestionDailyDouble(question) )
					div.childNodes[0].innerText = 'DD';
			}
			div.classList.toggle("hidden", false);
			div.dataset.id = question.id;

			div.onclick = async event => {
				await game.onQuestionClicked(question);
			};
			

		}


	}

	renderBoard(){

		const game = this.game;
		const board = game.getActiveBoard();
		let categories = board.categories;
		this.categories.childNodes.forEach((c) => c.classList.toggle('hidden', true));
		for( let i = 0; i < categories.length; ++i ){
			
			const cat = categories[i];
			let div = this.categories.childNodes[i];
			if( !div ){

				div = document.createElement('div');
				div.classList.add('category');
				this.categories.append(div);

			}

			if( cat instanceof Category )
				this.renderCategory(div, cat);
			div.classList.toggle('hidden', !cat);

		}


	}

	renderStatus(){
		
		const game = this.game;
		const notices = [];
		
		if( !game.hasFinalQuestion() )
			notices.push('Final question is invalid.');

		let boardSizeUneven = false;
		for( let i = 0; i < game.boards.length; ++i ){
			
			if( game.boards[i].isEmpty() )
				notices.push(`Board ${i+1} is empty.`);
			else if( game.boards[i].hasInvalidQuestion() )
				notices.push(`Board ${i+1} has invalid questions.`);
			
			if( game.boards[0].categories.length !== game.boards[i].categories.length )
				boardSizeUneven = true;

		}

		if( boardSizeUneven )
			notices.push('Board size is uneven.');


		const ul = document.createElement('ul');
		for( let notice of notices ){
			const li = document.createElement('li');
			li.innerText = notice;
			ul.append(li);
		}

		this.status.replaceChildren(ul);
		
	}

	toggleScoreBoard( on = false ){

		this.scoreboard.classList.toggle('hidden', !on);

		if( !on )
			return;

		const table = document.createElement('table');
		this.scoreboard.replaceChildren(table);

		const teams = this.game.teams.filter(team => team.active);
		teams.sort((a,b) => b.score - a.score);
		for( const team of teams ){
			
			const tr = document.createElement('tr');

			tr.classList.remove(...Constants.BUTTON_ENUM);
			tr.classList.add(team.getColorLabel());

			table.append(tr);
			const td = document.createElement('td');
			tr.append(td);
			td.innerText = team.getName();
			const td2 = document.createElement('td');
			tr.append(td2);
			td2.innerText = team.score;

		}


	}

	// Static modals
	toggleModal( on ){

		this.modal.classList.toggle('hidden', !on);

	}

	async showGameBrowser(){

		const game = this.game;
		let elements = [];

		// Edit active game
		let form = document.createElement('form');
		elements.push(form);
		let text = document.createElement('span');
		text.innerText = 'Name: ';
		form.append(text);
		let gameName = document.createElement('input');
		gameName.type = 'text';
		gameName.name = 'name';
		gameName.value = game.name;
		gameName.autocomplete = 'off';
		form.append(gameName);

		gameName.addEventListener('input', () => {
			game.name = gameName.value;
			game.save();
			clearTimeout(gameName._save);
			gameName._save = setTimeout(() => game.draw(true), 500);
		});

		let br = document.createElement('br');
		form.append(br);

		text = document.createElement('span');
		text.innerText = 'Daily Doubles Per Board: ';
		form.append(text);
		let numDailyDoubles = document.createElement('input');
		numDailyDoubles.type = 'number';
		numDailyDoubles.name = 'nrDailyDoubles';
		numDailyDoubles.value = game.nrDailyDoubles;
		numDailyDoubles.min = 0;
		numDailyDoubles.step = 1;
		form.append(numDailyDoubles);

		numDailyDoubles.addEventListener('input', () => {
			game.nrDailyDoubles = parseInt(numDailyDoubles.value) || 0;
			game.resetIfNotStarted();
			game.save();
		});
		
		let hr = document.createElement('hr');
		elements.push(hr);






		// New Game
		let newForm = document.createElement('form');
		elements.push(newForm);
		let newInput = document.createElement('input');
		newInput.type = 'text';
		newInput.name = 'name';
		newInput.required = true;
		newInput.autocomplete = 'off';
		newForm.append(newInput);

		let newButton = document.createElement('input');
		newButton.type = 'submit';
		newButton.value = 'New Game';
		newForm.append(newButton);

		newForm.addEventListener('submit', async (event) => {
			event.preventDefault();

			const name = newInput.value.trim();
			if( !name )
				return;
			await Game.newGame(name);
			this.toggleModal(false);

		});

		



		


		// Import
		let importForm = document.createElement('form');
		elements.push(importForm);

		let importInput = document.createElement('input');
		importInput.type = 'file';
		importInput.accept = '.json,.zip,application/zip';
		importInput.multiple = false;
		importForm.append(importInput);


		importInput.addEventListener('change', async (event) => {
			event.preventDefault();
			
			const file = Array.from(event.target.files)[0];
			if( !file )
				return;

			try{
				let data = {};
				let zip = null;

				if( /\.zip$/i.test(file.name) || file.type === 'application/zip' ){
					zip = await JSZip.loadAsync(file);
					const manifest = zip.file('manifest.json');
					if( !manifest )
						throw new Error("The archive does not contain manifest.json");
					data = JSON.parse(await manifest.async('text'));
				}
				else{
					data = JSON.parse(await file.text());
				}

				if( Array.isArray(data.categories) ){

					const importedCategories = [];
					for( const categoryData of data.categories ){

						const category = await Category.import(categoryData);
						if( zip )
							await category.importFiles(zip);
						importedCategories.push(category);

					}

				}

				const gameData = data.game;
				if( !gameData || typeof gameData !== 'object' )
					throw new Error("The import does not contain valid game data");

				const game = new Game(gameData);
				await Game.saveGame(game);
				this.toggleModal(false);
				await Game.loadGame(game.id);
				
			}
			catch( error ){
				console.error("Unable to import game", error);
				alert("Unable to import game: " + (error.message || error));
			}
			finally{
				event.target.value = '';
			}
	
		});


		hr = document.createElement('hr');
		elements.push(hr);

		// Listing
		let listing = document.createElement('table');
		listing.classList.add('listing');
		elements.push(listing);

		let tr = document.createElement('tr');
		listing.append(tr);
		let th = document.createElement('th');
		th.innerText = 'Name';
		tr.append(th);
		th = document.createElement('th');
		tr.append(th);

		const games = await Game.dbGetAllGames();
		for( let game of games ){

			let tr = document.createElement('tr');
			tr.dataset.id = game.id;
			tr.classList.add('category');
			if( game.id === Game.game.id )
				tr.classList.add('active');
			listing.append(tr);

			let td = document.createElement('td');
			td.innerText = game.name;
			td.classList.add('name');
			td.addEventListener('click', (event) => {
				Game.loadGame(game.id);
			});
			tr.append(td);

			td = document.createElement('td');

			if( games.length > 1 ){

				let del = document.createElement('input');
				del.type = 'button';
				del.value = 'Delete';
				del.addEventListener('click', async (event) => {
					if( confirm('Do you really want to delete this game?') ){

						Game.dbDeleteGame(game.id);
						if( Game.game.id === game.id ){
							let games = await Game.dbGetAllGames();
							await Game.loadGame(games[0].id);
						}
						this.showGameBrowser();

					}
				});
				td.append(del);

			}

			let ex = document.createElement('input');
			ex.type = 'button';
			ex.value = 'Export (w.Cat)';
			ex.addEventListener('click', async (event) => {
				
				const categories = await game.getAllCategories();
				const out = {
					game : game.dump(),
					categories : categories.map(category => category.dump())
				};

				const zip = new JSZip();
				zip.file('manifest.json', JSON.stringify(out));
				for( const category of categories ){
					for( const file of await category.getAllFiles() )
						zip.file(file.name, file);
				}

				const blob = await zip.generateAsync({type: 'blob'});
				const url = URL.createObjectURL(blob);
				const a = document.createElement('a');
				a.href = url;
				let name = game.name.replace(/[^A-Z0-9]/ig, "_");
				a.download = 'JeopardyGame_'+name+'.zip';
				a.click();
				URL.revokeObjectURL(url);

			});
			td.append(ex);

			tr.append(td);

		}


		this.modalContent.replaceChildren(...elements);
		this.toggleModal(true);

	}

	async showCategoryBrowser(){

		const game = this.game;
		let elements = [];

		// New category
		let form = document.createElement('form');
		elements.push(form);
		let input = document.createElement('input');
		input.type = 'text';
		input.name = 'name';
		input.required = true;
		input.autocomplete = 'off';
		form.append(input);

		let button = document.createElement('input');
		button.type = 'submit';
		button.value = 'New Category';
		form.append(button);

		form.addEventListener('submit', async (event) => {

			event.preventDefault();
			const name = input.value.trim().toUpperCase();
			if( !name )
				return;
			await Game.dbCreateCategory(name);
			this.showCategoryBrowser();
			
		});


		// Import
		let importForm = document.createElement('form');
		elements.push(importForm);

		let importInput = document.createElement('input');
		importInput.type = 'file';
		importInput.accept = '.json,.zip,application/zip';
		importInput.multiple = true;
		importForm.append(importInput);

		importInput.addEventListener('change', async (event) => {
			event.preventDefault();
			
			const files = Array.from(event.target.files);

			for( const file of files ){
				try{
					let data;
					let zip = null;

					if( /\.zip$/i.test(file.name) || file.type === 'application/zip' ){
						zip = await JSZip.loadAsync(file);
						const manifest = zip.file('manifest.json');
						if( !manifest )
							throw new Error("The archive does not contain manifest.json");
						data = JSON.parse(await manifest.async('text'));
					}
					else{
						data = JSON.parse(await file.text());
					}

					const category = await Category.import(data, game);
					if( zip )
						await category.importFiles(zip);
				}
				catch( error ){
					console.error("Unable to import category", file.name, error);
					alert("Unable to import " + file.name + ": " + (error.message || error));
				}
			}

			game.draw(true);
			game.save();
			event.target.value = '';
			this.showCategoryBrowser();
					
		});


		// Listing
		const overflowDiv = document.createElement('div');
		overflowDiv.classList.add('overflow');
		elements.push(overflowDiv);

		let listing = document.createElement('table');
		listing.classList.add('listing');
		overflowDiv.appendChild(listing);

		let tr = document.createElement('tr');
		listing.append(tr);
		let th = document.createElement('th');
		th.innerText = 'Name';
		tr.append(th);
		th = document.createElement('th');
		th.innerText = 'Nr Questions';
		tr.append(th);
		th = document.createElement('th');
		tr.append(th);

		const categories = await Game.dbGetAllCategories();
		categories.sort((a,b) => {
			
			const aActive = game.getCategoryByIDAnyBoard(a.id);
			const bActive = game.getCategoryByIDAnyBoard(b.id);
			if( aActive !== bActive )
				return aActive ? -1 : 1;
			return a.name.localeCompare(b.name);

		});
		for( let category of categories ){

			let tr = document.createElement('tr');
			const active = game.getCategoryByIDAnyBoard(category.id);
			if( active )
				tr.classList.add('active');
			tr.dataset.id = category.id;
			tr.classList.add('category');
			listing.append(tr);
			let td = document.createElement('td');
			td.innerText = category.name;
			td.classList.add('name');
			td.addEventListener('click', (event) => {
				if( !active )
					game.addCategory(category)
				else
					game.removeCategory(category.id);
				this.showCategoryBrowser();
			});
			tr.append(td);
			td = document.createElement('td');
			td.innerText = category.questions.length;
			tr.append(td);
			td = document.createElement('td');
			let del = document.createElement('input');
			del.type = 'button';
			del.value = 'Delete';
			del.addEventListener('click', async (event) => {
				if( confirm('Do you really want to delete this category?') ){
					game.removeCategory(category.id);
					try{
						await category.onDelete();
					}catch(err){
						console.error(err);
					}
					Game.dbDeleteCategory(category.id);
					this.showCategoryBrowser();
				}
			});
			td.append(del);

			let ex = document.createElement('input');
			ex.type = 'button';
			ex.value = 'Export';
			ex.addEventListener('click', async (event) => {
				
				const files = await category.getAllFiles();
				const name = category.name.replace(/[^A-Z0-9]/ig, "_");
				const outName = 'JeopardyCategory_'+name;

				// If there are no files, just download the JSON file
				if( !files.length ){

					const blob = new Blob([JSON.stringify(category.dump())], { type: 'application/json' });
					const url = URL.createObjectURL(blob);
					const a = document.createElement('a');
					a.href = url;
					a.download = outName+'.json';
					a.click();
					URL.revokeObjectURL(url);

				}
				else{

					const zip = new JSZip();
					zip.file('manifest.json', JSON.stringify(category.dump()));
					for( const file of files )
						zip.file(file.name, file);

					const blob = await zip.generateAsync({type: 'blob'});
					const url = URL.createObjectURL(blob);
					const a = document.createElement('a');
					a.href = url;
					a.download = outName+'.zip';
					a.click();
					URL.revokeObjectURL(url);
				}

			});
			td.append(ex);

			tr.append(td);

		}


		this.modalContent.replaceChildren(...elements);
		this.toggleModal(true);

	}

	// Category may also be the this.game, in which case we edit the final question (questionHint should be supplied)
	showQuestionEditor( category, question, questionHint = '' ){

		const isFinalQuestion = category instanceof Game;
		if( !(category instanceof Category) && !isFinalQuestion ){
			console.warn("Object in following error:", category);
			throw new Error("showQuestionEditor called with non-Category object");
		}
		if( !(question instanceof Question) )
			throw new Error("showQuestionEditor called with non-Question object");

		const game = this.game;
		let elements = [], span;

		if( isFinalQuestion ){

			span = document.createElement('span');
			span.innerText = 'Question Category: ';
			elements.push(span);

			elements.push(document.createElement('br'));

			let cInput = document.createElement('input');
			cInput.name = 'category';
			cInput.value = questionHint;
			elements.push(cInput);
			cInput.addEventListener('input', () => {
				
				clearTimeout(cInput._save);
				game.finalQuestionCategory = cInput.value.trim();
				game.save();
				this.renderStatus();
					
			});
			elements.push(document.createElement('br'));

		}

		let saveTimeout;

		const save = async () => {

			clearTimeout(saveTimeout);
			saveTimeout = setTimeout(() => {
				if( category instanceof Game ){
					game.save();
					this.renderStatus();
				}
				else{
					Game.dbSaveCategory(category);
					this.draw();
				}
			}, 500);

		};

		span = document.createElement('span');
		span.innerText = 'Question: ';
		elements.push(span);
		let qInput = document.createElement('textarea');
		qInput.name = 'question';
		qInput.value = question.question;
		elements.push(qInput);
		qInput.addEventListener('input', async () => {
			
			clearTimeout(qInput._save);
			const pre = question.isMediaQuestion();
			question.question = qInput.value.trim();
			if( !isFinalQuestion && pre && !question.isMediaQuestion() )
				await question.deleteFile();
			save();

		});

		// File upload
		if( !isFinalQuestion ){
			const clearFileDragHover = () => qInput.classList.remove('fileDragHover');

			qInput.addEventListener('dragenter', event => {
				event.preventDefault();
				qInput.classList.add('fileDragHover');
			});

			qInput.addEventListener('dragover', event => {
				event.preventDefault();
				if( event.dataTransfer )
					event.dataTransfer.dropEffect = 'copy';
			});

			qInput.addEventListener('dragleave', event => {
				if( !qInput.contains(event.relatedTarget) )
					clearFileDragHover();
			});

			qInput.addEventListener('drop', async event => {
				event.preventDefault();
				clearFileDragHover();

				const file = event.dataTransfer?.files?.[0];
				if( !file )
					return;

				try{
					await question.uploadFile(file);
					qInput.value = question.question;
					await Game.dbSaveCategory(category);
					this.draw();
				}
				catch( error ){
					console.error(error);
				}
			});
		}

		span = document.createElement('span');
		span.innerText = 'Answer: ';
		elements.push(span);
		let aInput = document.createElement('textarea');
		aInput.name = 'answer';
		aInput.value = question.answer;
		elements.push(aInput);

		aInput.addEventListener('input', () => {
			
			
			question.answer = aInput.value.trim();
			save();
			
		});

		let label = document.createElement('label');
		elements.push(label);
		let preventUppercase = document.createElement('input');
		preventUppercase.type = "checkbox";
		label.appendChild(preventUppercase);
		label.appendChild(document.createTextNode("Tillåt små bokstäver"));
		preventUppercase.checked = Boolean(question.allowLowercase);

		preventUppercase.addEventListener('change', () => {
			question.allowLowercase = preventUppercase.checked;
			save();

		});


		this.modalContent.replaceChildren(...elements);

		this.toggleModal(true);

	}


	fitText( element, container, min = 12, max = 240 ){
		if( !(element instanceof HTMLElement) || !(container instanceof HTMLElement) )
			return;

		const parent = container;
		const width = Math.max(parent.clientWidth || parseFloat(getComputedStyle(parent).width) || 1, 1);
		const height = Math.max(parent.clientHeight || parseFloat(getComputedStyle(parent).height) || 1, 1);
		const upper = Math.min(max, Math.max(width, height) * 0.35);
		let low = min;
		let high = upper;
		let best = parseFloat(getComputedStyle(element).fontSize) || upper;

		element.style.display = 'block';
		element.style.width = `${Math.max(width - 24, 1)}px`;
		element.style.maxWidth = `${Math.max(width - 24, 1)}px`;
		element.style.maxHeight = `${Math.max(height - 24, 1)}px`;
		element.style.hyphens = 'auto';

		requestAnimationFrame(() => {
			for( let i = 0; i < 14; ++i ){
				const mid = (low + high) / 2;
				element.style.fontSize = `${mid}px`;
				const fits = element.scrollWidth <= Math.max(width - 24, 1) && element.scrollHeight <= Math.max(height - 24, 1);
				if( fits ){
					best = mid;
					low = mid;
				}
				else{
					high = mid;
				}
			}
			element.style.fontSize = `${best}px`;
		});
	}

	// Show the question in game
	async toggleQuestion( question, answered = false ){
		
		if( this.questionSound ){
			this.questionSound = null;
			Game.audio.unregisterSound('_question_');
		}

		if( !(question instanceof Question) ){
			this.question.classList.toggle("disabled", true);
			return;
		}

		// The div on the board
		const questionDiv = this.board.querySelector('div[data-id=\''+question.id+'\']');
		let left = 0, top = 0;
		// Get center of question div in window coordinates
		if( questionDiv ){
			const rect = questionDiv.getBoundingClientRect();
			left = rect.left + rect.width/2;
			top = rect.top + rect.height/2;
		}

		const content = this.questionContent;
		content.classList.remove('image', 'sound', 'anyCase');

		if( question.allowLowercase )
			content.classList.add('anyCase');
		
		
		if( question.isImageQuestion() && !answered ){
			content.classList.add('image');
			const img = document.createElement('img');
			img.src = await question.getFileUrl();
			this.questionText.replaceChildren(img);
		}
		else if( question.isSoundQuestion() && !answered ){

			content.classList.add('sound');
			this.questionText.innerText = '🎵';
			const file = await question.getFileUrl();
			await Game.audio.registerSound("_question_", file);
			this.questionSound = Game.audio.playSound('_question_');

		}
		else{

			this.questionText.replaceChildren();
			this.questionText.innerText = answered ? question.answer : question.question;
			this.questionText.style.fontSize = '';
			this.fitText(this.questionText, this.questionContent, 18, 320);

		}

		this.toggleQuestionActive(false);

		this.questionContent.classList.toggle('noTransition', true);
		// Convert to percent
		this.questionContent.style.left = left/window.innerWidth * 100 + '%';
		this.questionContent.style.top = top/window.innerHeight * 100 + '%';

		setTimeout(() => {
			this.questionContent.classList.toggle('noTransition', false);
			this.questionContent.style.top = '50%';
			this.questionContent.style.left = '50%';
			this.question.classList.toggle("disabled", false);
		}, 50);
		

	}

	setQuestionTimeLeft( timeLeft, max = 6 ){

		// First make sure we have enough divs
		for( let i = this.questionTimer.children.length; i < max; ++i ){
			this.questionTimer.append(document.createElement('div'));
		}

		// Hide if we have too many
		for( let i = 0; i < this.questionTimer.children.length; ++i ){
			this.questionTimer.children[i].classList.toggle('hidden', i >= max);
		}
		
		for( let i = 0; i < max; ++i ){
			this.questionTimer.children[i].classList.toggle('disabled', i+1 > timeLeft);
		}


	}

	// Whether a team has buzzed in or not. If team is not a Team, the set inactive
	toggleQuestionActive( team ){

		this.setQuestionTimeLeft(0,0);
		this.questionContent.classList.toggle('active', Boolean(team));
		if( !team ){
			this.questionTeam.innerText = '';
			this.questionContent.classList.remove(...Constants.BUTTON_ENUM);
		}

		if( team instanceof Team ){
			this.questionTeam.innerText = team.getName();
			this.questionContent.classList.add(team.getColorLabel());
		}

	}


	setControls(...controls){

		let elements = [];
		for( let i = 0; i < controls.length; ++i ){
			const li = document.createElement('li');
			li.innerText = controls[i];
			elements.push(li);
		}
		this.controls.replaceChildren(...elements);

	}



};
