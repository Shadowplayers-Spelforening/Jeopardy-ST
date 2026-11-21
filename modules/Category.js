import Autoloader from "./_Autoloader.js";
import Question from "./Question.js";
import JSZip from "../lib/jszip.min.js";
import Game from "./Game.js";

export default class Category extends Autoloader{

	static MAX_QUESTIONS = 5;

	id = "";
	name = "";
	questions = [];

	objectUrls = new Map();		// prevents memory leak

	constructor( data ){
		super(data);
		this.id = crypto.randomUUID();
		this.autoLoad(data);
	}

	onLoaded(){
		
		this.questions = Question.loadThese(this.questions);
		if( !this.questions.length ){

			for( let i = 0; i < Category.MAX_QUESTIONS; ++i )
				this.questions.push(new Question({}));

		}
		for( const q of this.questions )
			q._category = this;

	}

	getQuestionByID( id ){

		for( let question of this.questions ){

			if( question.id === id )
				return question;

		}

	}

	recache( boardIndex = 0 ){

		let mul = 1.0 + boardIndex;
		for( let i = 0; i < this.questions.length; ++i )
			this.questions[i]._value = 200 * (i + 1) * mul;

	}

	dump(){
		return {
			id : this.id,
			name : this.name,
			questions : Question.dumpThese(this.questions),
		};
	}

	hasInvalidQuestion(){

		for( let question of this.questions ){
			
			if( !(question instanceof Question) )
				return true;
			if( !question.isValid() )
				return true;

		}
		return false;

	}

	async getDirectory( create = true ){

		if( !this.id )
			throw new Error("Cannot access files for a category without an ID");

		const root = await navigator.storage.getDirectory();
		return root.getDirectoryHandle(this.id, {create});

	}


	async getAllFiles(){

		let dir;
		try{
			dir = await this.getDirectory(false);
		}
		catch( error ){
			if( error && (error.name === "NotFoundError" || error.name === "NotFound") )
				return [];
			throw error;
		}

		const files = [];
		for await( const handle of dir.values() ){
			if( handle.kind !== "file" )
				continue;
			files.push(await handle.getFile());
		}
		return files;

	}

	static async import( obj, game ){

		if( !obj || typeof obj !== "object" )
			throw new Error("Invalid category import data");

		const category = new this(obj);

		const existing = await Game.dbGetCategoryById(category.id);
		if( existing )
			await existing.onDelete();

		await Game.dbSaveCategory(category);

		if( game ){
			game.addCategory(category);
		}

		return category;

	}

	async importFiles( zip ){

		if( !zip )
			return;

		let dir = null;
		for( const question of this.questions ){
			if( !question.isMediaQuestion() )
				continue;

			const entry = zip.file(question.id);
			if( !entry || entry.dir ){
				console.warn("Missing file in archive for question", question);
				continue;
			}

			if( !dir )
				dir = await this.getDirectory(true);

			const handle = await dir.getFileHandle(question.id, {create: true});
			const writable = await handle.createWritable();
			await writable.write(await entry.async("blob"));
			await writable.close();
		}

	}

	async onDelete(){
		if( !this.id )
			return false;

		const urls = this.objectUrls.values();
		for( const url of urls )
			URL.revokeObjectURL(url);

		const root = await navigator.storage.getDirectory();
		try{
			await root.removeEntry(this.id, {recursive: true});
		}
		catch( error ){
			if( error && (error.name === "NotFoundError" || error.name === "NotFound") )
				return;
			throw error;
		}
	}

	

};
